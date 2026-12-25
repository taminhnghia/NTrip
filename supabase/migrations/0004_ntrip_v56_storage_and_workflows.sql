-- =============================================================================
-- NTrip V5.6 Migration 0004: Storage Buckets, Customer Workflows, Disputes & Atomic Webhook RPC
-- Independent Supabase PostgreSQL project (never shared with NTrip Pro).
-- =============================================================================

-- 1. Supabase Storage Buckets (avatars, partner media, signed vouchers)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('ntrip-avatars', 'ntrip-avatars', false, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('ntrip-partner-media', 'ntrip-partner-media', true, 10485760, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('ntrip-vouchers', 'ntrip-vouchers', false, 2097152, ARRAY['application/pdf', 'image/png'])
ON CONFLICT (id) DO NOTHING;

-- 2. Saved Destinations & Notification Preferences
CREATE TABLE IF NOT EXISTS ntrip_saved_destinations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES ntrip_users(id) ON DELETE CASCADE,
  destination_slug TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, destination_slug)
);
CREATE INDEX IF NOT EXISTS idx_ntrip_saved_dest_user ON ntrip_saved_destinations(user_id);

CREATE TABLE IF NOT EXISTS ntrip_notification_preferences (
  user_id UUID PRIMARY KEY REFERENCES ntrip_users(id) ON DELETE CASCADE,
  email_booking BOOLEAN NOT NULL DEFAULT true,
  email_payment BOOLEAN NOT NULL DEFAULT true,
  email_reminders BOOLEAN NOT NULL DEFAULT true,
  email_promotions BOOLEAN NOT NULL DEFAULT false,
  in_app_enabled BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Customer Complaints & Dispute Resolution
CREATE TABLE IF NOT EXISTS ntrip_disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  master_order_id UUID NOT NULL REFERENCES ntrip_master_orders(id) ON DELETE RESTRICT,
  user_id UUID NOT NULL REFERENCES ntrip_users(id) ON DELETE RESTRICT,
  organization_id UUID REFERENCES ntrip_organizations(id) ON DELETE SET NULL,
  category TEXT NOT NULL CHECK (category IN ('service_quality', 'overcharge', 'no_show', 'cancellation', 'other')),
  status TEXT NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'UNDER_REVIEW', 'RESOLVED_REFUND', 'RESOLVED_NO_REFUND', 'CLOSED')),
  description TEXT NOT NULL,
  resolution_note TEXT,
  assigned_admin_id UUID REFERENCES ntrip_users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ntrip_disputes_status ON ntrip_disputes(status, created_at DESC);

-- 4. Promotions & Payment Processing Fees
CREATE TABLE IF NOT EXISTS ntrip_promotions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code TEXT NOT NULL UNIQUE,
  discount_type TEXT NOT NULL CHECK (discount_type IN ('fixed_vnd', 'percent_bps')),
  discount_value BIGINT NOT NULL CHECK (discount_value > 0),
  min_spend_vnd BIGINT NOT NULL DEFAULT 0 CHECK (min_spend_vnd >= 0),
  max_discount_vnd BIGINT CHECK (max_discount_vnd IS NULL OR max_discount_vnd >= 0),
  usage_limit INTEGER CHECK (usage_limit IS NULL OR usage_limit >= 1),
  used_count INTEGER NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  CHECK (ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS ntrip_payment_fees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID NOT NULL REFERENCES ntrip_payments(id) ON DELETE RESTRICT,
  provider TEXT NOT NULL CHECK (provider IN ('payos', 'demo_simulated')),
  fee_vnd BIGINT NOT NULL CHECK (fee_vnd >= 0),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (payment_id)
);

-- Enable RLS on new V5.6 user/governance tables
ALTER TABLE ntrip_saved_destinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_notification_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_disputes ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_payment_fees ENABLE ROW LEVEL SECURITY;

CREATE POLICY saved_dest_own ON ntrip_saved_destinations FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY notif_pref_own ON ntrip_notification_preferences FOR ALL USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY disputes_own_read ON ntrip_disputes FOR SELECT USING (user_id = auth.uid() OR ntrip_is_admin());
CREATE POLICY disputes_own_insert ON ntrip_disputes FOR INSERT WITH CHECK (user_id = auth.uid());
CREATE POLICY promotions_public_active ON ntrip_promotions FOR SELECT USING (is_active = true OR ntrip_is_admin());
CREATE POLICY payment_fees_finance_read ON ntrip_payment_fees FOR SELECT USING (ntrip_is_admin() OR ntrip_current_role() = 'finance');

-- 5. Atomic Idempotent PayOS Webhook Processing RPC
CREATE OR REPLACE FUNCTION ntrip_record_payment_webhook_atomic(
  p_idempotency_key TEXT,
  p_order_code BIGINT,
  p_amount_vnd BIGINT,
  p_reference TEXT,
  p_signature_valid BOOLEAN,
  p_payload JSONB
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_payment ntrip_payments%ROWTYPE;
  v_inserted_id UUID;
BEGIN
  IF NOT p_signature_valid THEN
    RAISE EXCEPTION 'PAYMENT_SIGNATURE_INVALID';
  END IF;

  INSERT INTO ntrip_payment_webhook_events (provider, idempotency_key, provider_order_code, signature_valid, payload)
  VALUES ('payos', p_idempotency_key, p_order_code, p_signature_valid, p_payload)
  ON CONFLICT (idempotency_key) DO NOTHING
  RETURNING id INTO v_inserted_id;

  IF v_inserted_id IS NULL THEN
    RETURN jsonb_build_object('duplicate', true, 'payment_status', 'ALREADY_PROCESSED');
  END IF;

  SELECT * INTO v_payment FROM ntrip_payments WHERE provider_order_code = p_order_code FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'PAYMENT_NOT_FOUND';
  END IF;
  IF v_payment.amount_vnd <> p_amount_vnd THEN
    RAISE EXCEPTION 'PAYMENT_AMOUNT_MISMATCH';
  END IF;

  IF v_payment.status <> 'PAID' THEN
    UPDATE ntrip_payments SET status = 'PAID', paid_at = now() WHERE id = v_payment.id;
    UPDATE ntrip_master_orders
       SET payment_status = 'PAID',
           order_status = 'CONFIRMED',
           total_collected_vnd = total_collected_vnd + p_amount_vnd,
           updated_at = now()
     WHERE id = v_payment.master_order_id;
  END IF;

  RETURN jsonb_build_object('duplicate', false, 'payment_status', 'PAID', 'reference', p_reference);
END;
$$;
