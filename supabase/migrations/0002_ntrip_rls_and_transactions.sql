-- =============================================================================
-- NTrip V5.4 Migration 0002: Row-Level Security (RLS) & Transactional RPCs
-- Enforces least-privilege access control and atomic inventory locking.
-- =============================================================================

-- Helper role check functions (SECURITY DEFINER with safe fixed search_path)
CREATE OR REPLACE FUNCTION ntrip_current_role()
RETURNS ntrip_role LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT COALESCE((SELECT role FROM ntrip_users WHERE id = auth.uid()), 'customer'::ntrip_role);
$$;

CREATE OR REPLACE FUNCTION ntrip_is_admin()
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT ntrip_current_role() IN ('admin', 'super_admin');
$$;

CREATE OR REPLACE FUNCTION ntrip_is_org_member(p_org_id UUID)
RETURNS BOOLEAN LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM ntrip_partner_members
    WHERE organization_id = p_org_id AND user_id = auth.uid()
  );
$$;

-- Enable RLS across all tenant/user/financial tables
ALTER TABLE ntrip_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_saved_travelers ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_partner_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_service_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_inventory_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_resource_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_quotes ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_holds ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_master_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_sub_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_booking_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_refunds ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_ledger_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_commissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_settlements ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_audit_logs ENABLE ROW LEVEL SECURITY;

-- Users & saved travelers: own record only (admins read-only)
CREATE POLICY users_select_own ON ntrip_users FOR SELECT USING (id = auth.uid() OR ntrip_is_admin());
CREATE POLICY users_update_own ON ntrip_users FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid() AND role = (SELECT role FROM ntrip_users WHERE id = auth.uid()));
CREATE POLICY travelers_own_all ON ntrip_saved_travelers FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- Public catalog read (published & non-archived only); partner members manage own org
CREATE POLICY variants_public_read ON ntrip_service_variants FOR SELECT
  USING (publication_status = 'PUBLISHED' AND is_archived = false OR ntrip_is_org_member(organization_id) OR ntrip_is_admin());
CREATE POLICY variants_partner_write ON ntrip_service_variants FOR ALL
  USING (ntrip_is_org_member(organization_id) OR ntrip_is_admin())
  WITH CHECK (ntrip_is_org_member(organization_id) OR ntrip_is_admin());

-- Quotes & Holds: owner only (service role handles cross-session maintenance/expiry)
CREATE POLICY quotes_select_own ON ntrip_quotes FOR SELECT USING (user_id = auth.uid() OR ntrip_is_admin());
CREATE POLICY holds_select_own ON ntrip_holds FOR SELECT USING (user_id = auth.uid() OR ntrip_is_admin());

-- Master Orders & Sub-Orders: customer sees own, partner sees own org sub-orders, admin sees all
CREATE POLICY orders_select_own ON ntrip_master_orders FOR SELECT USING (user_id = auth.uid() OR ntrip_is_admin());
CREATE POLICY sub_orders_select_tenant ON ntrip_sub_orders FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM ntrip_master_orders mo WHERE mo.id = master_order_id AND mo.user_id = auth.uid())
    OR ntrip_is_org_member(organization_id)
    OR ntrip_is_admin()
  );

-- Financial tables: strict read-only for finance/admin (or own org settlements); writes service_role only
CREATE POLICY payments_select_own ON ntrip_payments FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM ntrip_master_orders mo WHERE mo.id = master_order_id AND mo.user_id = auth.uid())
    OR ntrip_is_admin()
    OR ntrip_current_role() = 'finance'
  );
CREATE POLICY ledger_finance_read ON ntrip_ledger_entries FOR SELECT
  USING (ntrip_is_admin() OR ntrip_current_role() = 'finance');
CREATE POLICY settlements_tenant_read ON ntrip_settlements FOR SELECT
  USING (ntrip_is_org_member(organization_id) OR ntrip_is_admin() OR ntrip_current_role() = 'finance');

-- Reviews, Notifications & Audit Logs
CREATE POLICY reviews_public_visible ON ntrip_reviews FOR SELECT USING (moderation_status = 'VISIBLE' OR user_id = auth.uid() OR ntrip_is_admin());
CREATE POLICY reviews_insert_own ON ntrip_reviews FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY notifications_select_own ON ntrip_notifications FOR SELECT USING (user_id = auth.uid());
CREATE POLICY audit_admin_read ON ntrip_audit_logs FOR SELECT USING (ntrip_is_admin());

-- Transactional Hold Expiry Recovery
CREATE OR REPLACE FUNCTION ntrip_expire_stale_holds(p_now TIMESTAMPTZ DEFAULT now())
RETURNS INTEGER LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_count INTEGER := 0;
BEGIN
  UPDATE ntrip_holds
     SET status = 'EXPIRED', released_at = p_now
   WHERE status = 'ACTIVE' AND expires_at <= p_now;
  GET DIAGNOSTICS v_count = ROW_COUNT;

  UPDATE ntrip_resource_blocks
     SET status = 'EXPIRED'
   WHERE status = 'ACTIVE' AND expires_at IS NOT NULL AND expires_at <= p_now;

  RETURN v_count;
END;
$$;

-- Atomic Hold Creation with Row-Level Locking
CREATE OR REPLACE FUNCTION ntrip_create_hold_atomic(
  p_quote_id UUID,
  p_resource_id UUID,
  p_start_at TIMESTAMPTZ,
  p_end_at TIMESTAMPTZ,
  p_session_id TEXT,
  p_ttl_seconds INTEGER DEFAULT 600
)
RETURNS UUID LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_quote ntrip_quotes%ROWTYPE;
  v_hold_id UUID;
  v_expires TIMESTAMPTZ := now() + make_interval(secs => GREATEST(60, LEAST(p_ttl_seconds, 1800)));
BEGIN
  PERFORM ntrip_expire_stale_holds(now());

  SELECT * INTO v_quote FROM ntrip_quotes WHERE id = p_quote_id FOR UPDATE;
  IF NOT FOUND OR v_quote.status <> 'ISSUED' OR v_quote.expires_at <= now() THEN
    RAISE EXCEPTION 'QUOTE_INVALID_OR_EXPIRED';
  END IF;
  IF v_quote.session_id <> p_session_id THEN
    RAISE EXCEPTION 'SESSION_MISMATCH';
  END IF;

  INSERT INTO ntrip_holds (quote_id, user_id, session_id, status, expires_at)
  VALUES (p_quote_id, v_quote.user_id, p_session_id, 'ACTIVE', v_expires)
  RETURNING id INTO v_hold_id;

  -- Exclusion constraint ex_ntrip_no_overlap_blocks atomically rejects overlapping bookings
  INSERT INTO ntrip_resource_blocks (resource_id, block_type, status, owner_ref, session_id, time_range, expires_at)
  VALUES (p_resource_id, 'HOLD', 'ACTIVE', v_hold_id::text, p_session_id, tstzrange(p_start_at, p_end_at, '[)'), v_expires);

  RETURN v_hold_id;
END;
$$;
