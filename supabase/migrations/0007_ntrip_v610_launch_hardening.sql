-- =============================================================================
-- NTrip V6.1.0 Migration 0007: Launch Hardening — Atomic Checkout+Pilot Lock,
-- Refund Settlement State Machine, Email Outbox Idempotency, Role Guard Trigger,
-- and Least-Privilege SECURITY DEFINER RPC Grants.
-- Independent Supabase PostgreSQL project (never shared with NTrip Pro).
-- Never execute 0003_ntrip_seed_dev_only.sql on STAGING or PRODUCTION.
-- =============================================================================

-- 1. Widen ntrip_refunds.status to distinguish FAILED and NOT_APPLICABLE explicitly
DO $$
DECLARE
  v_conname TEXT;
BEGIN
  FOR v_conname IN
    SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
     WHERE t.relname = 'ntrip_refunds'
       AND c.contype = 'c'
       AND pg_get_constraintdef(c.oid) LIKE '%status%'
  LOOP
    EXECUTE format('ALTER TABLE ntrip_refunds DROP CONSTRAINT %I', v_conname);
  END LOOP;
END;
$$;

ALTER TABLE ntrip_refunds
  ADD CONSTRAINT ntrip_refunds_status_check
  CHECK (status IN ('REQUESTED', 'APPROVED', 'PROCESSING', 'COMPLETED', 'FAILED', 'REJECTED', 'NOT_APPLICABLE'));

-- 2. Widen ntrip_ledger_entries.entry_type to separate REFUND_REQUESTED liability from settled REFUND_ISSUED
DO $$
DECLARE
  v_conname TEXT;
BEGIN
  FOR v_conname IN
    SELECT c.conname
      FROM pg_constraint c
      JOIN pg_class t ON t.oid = c.conrelid
     WHERE t.relname = 'ntrip_ledger_entries'
       AND c.contype = 'c'
       AND pg_get_constraintdef(c.oid) LIKE '%entry_type%'
  LOOP
    EXECUTE format('ALTER TABLE ntrip_ledger_entries DROP CONSTRAINT %I', v_conname);
  END LOOP;
END;
$$;

ALTER TABLE ntrip_ledger_entries
  ADD CONSTRAINT ntrip_ledger_entries_entry_type_check
  CHECK (entry_type IN (
    'CHARGE', 'DISCOUNT', 'DEPOSIT_COLLECTED', 'DEPOSIT_REFUNDED',
    'PAYMENT_RECEIVED', 'PLATFORM_FEE', 'PARTNER_COMMISSION',
    'CREATOR_COMMISSION', 'COMMISSION_REVERSAL',
    'REFUND_REQUESTED', 'REFUND_ISSUED', 'REFUND_REVERSED', 'SETTLEMENT_PAYOUT'
  ));

-- 3. Replace ntrip_cancel_booking_atomic so a cash refund is NEVER recorded as COMPLETED / REFUND_ISSUED before settlement
CREATE OR REPLACE FUNCTION ntrip_cancel_booking_atomic(
  p_booking_ref TEXT,
  p_actor_user_id UUID,
  p_actor_role TEXT,
  p_reason TEXT,
  p_idempotency_key TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_existing_refund ntrip_refunds%ROWTYPE;
  v_order ntrip_master_orders%ROWTYPE;
  v_earliest_start TIMESTAMPTZ;
  v_policy TEXT := 'FREE_24H';
  v_hours_before DOUBLE PRECISION := 0;
  v_refund_vnd BIGINT := 0;
  v_refund_status TEXT;
  v_refund_id UUID;
  v_prev_hash TEXT := 'GENESIS';
  v_entry_hash TEXT;
BEGIN
  SELECT * INTO v_existing_refund FROM ntrip_refunds WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'duplicate', true,
      'refundId', v_existing_refund.id,
      'refundVnd', v_existing_refund.amount_vnd,
      'refundStatus', v_existing_refund.status
    );
  END IF;

  SELECT * INTO v_order FROM ntrip_master_orders WHERE booking_ref = p_booking_ref FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'BOOKING_NOT_FOUND';
  END IF;

  IF p_actor_role NOT IN ('admin', 'super_admin', 'finance', 'support')
     AND v_order.user_id IS DISTINCT FROM p_actor_user_id THEN
    RAISE EXCEPTION 'BOOKING_OWNERSHIP_MISMATCH';
  END IF;

  IF v_order.order_status = 'CANCELLED' THEN
    RAISE EXCEPTION 'BOOKING_ALREADY_CANCELLED';
  END IF;
  IF v_order.order_status = 'COMPLETED' THEN
    RAISE EXCEPTION 'BOOKING_ALREADY_COMPLETED';
  END IF;

  SELECT MIN(bi.start_at) INTO v_earliest_start
    FROM ntrip_booking_items bi
    JOIN ntrip_sub_orders so ON so.id = bi.sub_order_id
   WHERE so.master_order_id = v_order.id;

  SELECT COALESCE(so.cancellation_policy, 'FREE_24H') INTO v_policy
    FROM ntrip_sub_orders so
   WHERE so.master_order_id = v_order.id
   ORDER BY so.created_at ASC
   LIMIT 1;

  IF v_earliest_start IS NOT NULL THEN
    v_hours_before := GREATEST(0, EXTRACT(EPOCH FROM (v_earliest_start - now())) / 3600.0);
  END IF;

  v_refund_vnd := CASE
    WHEN v_order.total_collected_vnd <= 0 THEN 0
    WHEN v_policy IN ('FREE_24H', 'FLEXIBLE_24H') AND v_hours_before >= 24 THEN v_order.total_collected_vnd
    WHEN v_policy = 'FLEXIBLE_50' AND v_hours_before >= 24 THEN v_order.total_collected_vnd / 2
    WHEN v_policy = 'NON_REFUNDABLE' THEN 0
    ELSE 0
  END;

  -- Zero-amount cancellation is NOT_APPLICABLE; monetary refunds ALWAYS start at REQUESTED
  v_refund_status := CASE WHEN v_refund_vnd > 0 THEN 'REQUESTED' ELSE 'NOT_APPLICABLE' END;

  UPDATE ntrip_resource_blocks
     SET status = 'RELEASED'
   WHERE status IN ('ACTIVE', 'CONFIRMED')
     AND (owner_ref = v_order.hold_id::text OR owner_ref = v_order.booking_ref);

  UPDATE ntrip_sub_orders
     SET status = 'CANCELLED'
   WHERE master_order_id = v_order.id AND status NOT IN ('FULFILLED', 'CANCELLED');

  UPDATE ntrip_master_orders
     SET order_status = 'CANCELLED',
         payment_status = CASE WHEN v_refund_vnd > 0 THEN 'REFUND_PENDING' ELSE payment_status END,
         updated_at = now()
   WHERE id = v_order.id;

  INSERT INTO ntrip_refunds (
    master_order_id, amount_vnd, status, reason, requested_by, idempotency_key, completed_at
  )
  VALUES (
    v_order.id, v_refund_vnd, v_refund_status, p_reason, p_actor_user_id, p_idempotency_key, NULL
  )
  RETURNING id INTO v_refund_id;

  -- Record REFUND_REQUESTED liability ONLY (REFUND_ISSUED is written strictly upon verified settlement evidence)
  IF v_refund_vnd > 0 THEN
    SELECT entry_hash INTO v_prev_hash
      FROM ntrip_ledger_entries
     ORDER BY sequence_no DESC
     LIMIT 1;
    v_prev_hash := COALESCE(v_prev_hash, 'GENESIS');
    v_entry_hash := encode(digest(v_prev_hash || '|' || p_idempotency_key || '|REFUND_REQUESTED|' || v_refund_vnd::text, 'sha256'), 'hex');

    INSERT INTO ntrip_ledger_entries (
      master_order_id, entry_type, amount_vnd, direction, idempotency_key, prev_hash, entry_hash, metadata
    )
    VALUES (
      v_order.id, 'REFUND_REQUESTED', v_refund_vnd, 'DEBIT', 'refund_req:' || p_idempotency_key,
      v_prev_hash, v_entry_hash,
      jsonb_build_object('policy', v_policy, 'hoursBeforeStart', round(v_hours_before::numeric, 2), 'refundId', v_refund_id)
    )
    ON CONFLICT (idempotency_key) DO NOTHING;
  END IF;

  IF v_order.user_id IS NOT NULL THEN
    INSERT INTO ntrip_notifications (user_id, channel, template_key, title, body, delivery_status)
    VALUES (
      v_order.user_id, 'in_app', 'booking_cancellation',
      'Booking cancelled: ' || v_order.booking_ref,
      CASE WHEN v_refund_vnd > 0
        THEN 'Your refund request of ' || v_refund_vnd::text || ' VND is pending finance approval.'
        ELSE 'Cancellation recorded with no monetary refund due under policy ' || v_policy || '.'
      END,
      'QUEUED'
    );
  END IF;

  INSERT INTO ntrip_audit_logs (actor_user_id, actor_role, action, target_type, target_id, metadata)
  VALUES (
    p_actor_user_id, p_actor_role, 'BOOKING_CANCELLED_ATOMIC', 'booking', v_order.booking_ref,
    jsonb_build_object('policy', v_policy, 'refundVnd', v_refund_vnd, 'refundId', v_refund_id, 'refundStatus', v_refund_status)
  );

  RETURN jsonb_build_object(
    'duplicate', false,
    'bookingRef', v_order.booking_ref,
    'policyApplied', v_policy,
    'collectedVnd', v_order.total_collected_vnd,
    'refundId', v_refund_id,
    'refundVnd', v_refund_vnd,
    'refundStatus', v_refund_status,
    'customerEmail', v_order.customer_email,
    'customerName', v_order.customer_name
  );
END;
$$;

-- 4. Strict Refund Settlement State Machine RPC
CREATE OR REPLACE FUNCTION ntrip_transition_refund_status_atomic(
  p_refund_id UUID,
  p_actor_user_id UUID,
  p_actor_role TEXT,
  p_next_status TEXT,
  p_provider_refund_ref TEXT DEFAULT NULL,
  p_note TEXT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_refund ntrip_refunds%ROWTYPE;
  v_allowed BOOLEAN := false;
  v_prev_hash TEXT := 'GENESIS';
  v_entry_hash TEXT;
BEGIN
  IF p_actor_role NOT IN ('finance', 'admin', 'super_admin') THEN
    RAISE EXCEPTION 'INSUFFICIENT_ROLE';
  END IF;

  SELECT * INTO v_refund FROM ntrip_refunds WHERE id = p_refund_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'INVALID_REFUND_NOT_FOUND';
  END IF;

  v_allowed := (
    (v_refund.status = 'REQUESTED' AND p_next_status IN ('APPROVED', 'REJECTED'))
    OR (v_refund.status = 'APPROVED' AND p_next_status IN ('PROCESSING', 'REJECTED'))
    OR (v_refund.status = 'PROCESSING' AND p_next_status IN ('COMPLETED', 'FAILED'))
    OR (v_refund.status = 'FAILED' AND p_next_status = 'PROCESSING')
  );

  IF NOT v_allowed THEN
    RAISE EXCEPTION 'INVALID_REFUND_TRANSITION';
  END IF;

  IF p_next_status = 'COMPLETED' AND (p_provider_refund_ref IS NULL OR length(trim(p_provider_refund_ref)) < 4) THEN
    RAISE EXCEPTION 'INVALID_SETTLEMENT_EVIDENCE_REQUIRED';
  END IF;

  UPDATE ntrip_refunds
     SET status = p_next_status,
         approved_by = CASE WHEN p_next_status = 'APPROVED' THEN p_actor_user_id ELSE approved_by END,
         provider_refund_ref = COALESCE(NULLIF(trim(p_provider_refund_ref), ''), provider_refund_ref),
         completed_at = CASE WHEN p_next_status = 'COMPLETED' THEN now() ELSE completed_at END
   WHERE id = p_refund_id;

  IF p_next_status = 'COMPLETED' AND v_refund.amount_vnd > 0 THEN
    UPDATE ntrip_master_orders
       SET payment_status = 'REFUNDED', updated_at = now()
     WHERE id = v_refund.master_order_id;

    SELECT entry_hash INTO v_prev_hash FROM ntrip_ledger_entries ORDER BY sequence_no DESC LIMIT 1;
    v_prev_hash := COALESCE(v_prev_hash, 'GENESIS');
    v_entry_hash := encode(digest(v_prev_hash || '|' || v_refund.id::text || '|REFUND_ISSUED|' || v_refund.amount_vnd::text || '|' || trim(p_provider_refund_ref), 'sha256'), 'hex');

    INSERT INTO ntrip_ledger_entries (
      master_order_id, entry_type, amount_vnd, direction, idempotency_key, prev_hash, entry_hash, metadata
    )
    VALUES (
      v_refund.master_order_id, 'REFUND_ISSUED', v_refund.amount_vnd, 'DEBIT',
      'refund_settled:' || v_refund.id::text, v_prev_hash, v_entry_hash,
      jsonb_build_object('providerRefundRef', trim(p_provider_refund_ref), 'note', COALESCE(p_note, ''))
    )
    ON CONFLICT (idempotency_key) DO NOTHING;
  ELSIF p_next_status IN ('REJECTED', 'FAILED') AND v_refund.amount_vnd > 0 THEN
    SELECT entry_hash INTO v_prev_hash FROM ntrip_ledger_entries ORDER BY sequence_no DESC LIMIT 1;
    v_prev_hash := COALESCE(v_prev_hash, 'GENESIS');
    v_entry_hash := encode(digest(v_prev_hash || '|' || v_refund.id::text || '|REFUND_REVERSED|' || p_next_status, 'sha256'), 'hex');

    INSERT INTO ntrip_ledger_entries (
      master_order_id, entry_type, amount_vnd, direction, idempotency_key, prev_hash, entry_hash, metadata
    )
    VALUES (
      v_refund.master_order_id, 'REFUND_REVERSED', v_refund.amount_vnd, 'CREDIT',
      'refund_rev:' || v_refund.id::text || ':' || p_next_status, v_prev_hash, v_entry_hash,
      jsonb_build_object('status', p_next_status, 'note', COALESCE(p_note, ''))
    )
    ON CONFLICT (idempotency_key) DO NOTHING;
  END IF;

  INSERT INTO ntrip_audit_logs (actor_user_id, actor_role, action, target_type, target_id, metadata)
  VALUES (
    p_actor_user_id, p_actor_role, 'REFUND_STATUS_TRANSITION', 'refund', v_refund.id::text,
    jsonb_build_object('fromStatus', v_refund.status, 'toStatus', p_next_status, 'providerRefundRef', NULLIF(trim(COALESCE(p_provider_refund_ref, '')), ''))
  );

  RETURN jsonb_build_object(
    'refundId', v_refund.id,
    'previousStatus', v_refund.status,
    'status', p_next_status,
    'amountVnd', v_refund.amount_vnd,
    'providerRefundRef', NULLIF(trim(COALESCE(p_provider_refund_ref, '')), '')
  );
END;
$$;

-- 5. Single Atomic Checkout + Pilot Limit Transaction (eliminates check-then-insert race condition)
CREATE OR REPLACE FUNCTION ntrip_create_order_with_pilot_check_atomic(
  p_quote_id UUID,
  p_hold_id UUID,
  p_session_id TEXT,
  p_idempotency_key TEXT,
  p_booking_ref TEXT,
  p_user_id UUID,
  p_customer_name TEXT,
  p_customer_email TEXT,
  p_customer_phone TEXT,
  p_voucher_signature TEXT,
  p_order_status TEXT,
  p_pilot_enabled BOOLEAN DEFAULT false,
  p_max_single_vnd BIGINT DEFAULT 15000000,
  p_max_daily_vnd BIGINT DEFAULT 100000000,
  p_promo_cap_vnd BIGINT DEFAULT 20000000
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_existing ntrip_master_orders%ROWTYPE;
  v_quote ntrip_quotes%ROWTYPE;
  v_hold ntrip_holds%ROWTYPE;
  v_today_volume BIGINT := 0;
  v_total_promo BIGINT := 0;
  v_order ntrip_master_orders%ROWTYPE;
BEGIN
  -- Serialize pilot volume/budget check AND master order insert in the SAME transaction
  IF p_pilot_enabled THEN
    PERFORM pg_advisory_xact_lock(601001);
  END IF;

  -- Idempotency check first
  SELECT * INTO v_existing FROM ntrip_master_orders WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN
    RETURN jsonb_build_object(
      'duplicate', true,
      'orderId', v_existing.id,
      'bookingRef', v_existing.booking_ref,
      'totalPayableVnd', v_existing.total_charges_vnd,
      'orderStatus', v_existing.order_status
    );
  END IF;

  SELECT * INTO v_quote FROM ntrip_quotes WHERE id = p_quote_id FOR UPDATE;
  IF NOT FOUND OR v_quote.status <> 'ISSUED' OR v_quote.expires_at <= now() THEN
    RAISE EXCEPTION 'INVALID_QUOTE_EXPIRED';
  END IF;
  IF v_quote.session_id <> p_session_id THEN
    RAISE EXCEPTION 'BOOKING_OWNERSHIP_MISMATCH';
  END IF;

  SELECT * INTO v_hold FROM ntrip_holds WHERE id = p_hold_id FOR UPDATE;
  IF NOT FOUND OR v_hold.status <> 'ACTIVE' OR v_hold.expires_at <= now() THEN
    RAISE EXCEPTION 'INVALID_HOLD_EXPIRED';
  END IF;
  IF v_hold.quote_id <> p_quote_id OR v_hold.session_id <> p_session_id THEN
    RAISE EXCEPTION 'BOOKING_OWNERSHIP_MISMATCH';
  END IF;

  IF p_pilot_enabled THEN
    IF v_quote.final_payable_vnd > p_max_single_vnd THEN
      RAISE EXCEPTION 'INVALID_PILOT_SINGLE_ORDER_CAP';
    END IF;

    SELECT COALESCE(SUM(total_charges_vnd), 0) INTO v_today_volume
      FROM ntrip_master_orders
     WHERE is_demo = false
       AND order_status <> 'CANCELLED'
       AND created_at >= date_trunc('day', now());

    IF v_today_volume + v_quote.final_payable_vnd > p_max_daily_vnd THEN
      RAISE EXCEPTION 'INVALID_PILOT_DAILY_VOLUME_CAP';
    END IF;

    SELECT COALESCE(SUM(discount_applied_vnd), 0) INTO v_total_promo
      FROM ntrip_promotion_redemptions;

    IF v_quote.discount_vnd > 0 AND v_total_promo + v_quote.discount_vnd > p_promo_cap_vnd THEN
      RAISE EXCEPTION 'INVALID_PILOT_PROMO_BUDGET_CAP';
    END IF;
  END IF;

  UPDATE ntrip_quotes SET status = 'CONVERTED' WHERE id = p_quote_id;
  UPDATE ntrip_holds SET status = 'CONVERTED' WHERE id = p_hold_id;
  UPDATE ntrip_resource_blocks
     SET status = 'CONFIRMED', block_type = 'CONFIRMED', owner_ref = p_booking_ref, expires_at = NULL
   WHERE status = 'ACTIVE' AND owner_ref = p_hold_id::text;

  INSERT INTO ntrip_master_orders (
    booking_ref, idempotency_key, user_id, quote_id, hold_id,
    customer_name, customer_email, customer_phone,
    order_status, payment_status,
    total_charges_vnd, total_discount_vnd, total_deposit_vnd, total_collected_vnd,
    voucher_signature, is_demo
  )
  VALUES (
    p_booking_ref, p_idempotency_key, p_user_id, p_quote_id, p_hold_id,
    p_customer_name, p_customer_email, p_customer_phone,
    CASE WHEN p_order_status IN ('PENDING_PAYMENT', 'CONFIRMED') THEN p_order_status ELSE 'PENDING_PAYMENT' END,
    'UNPAID',
    v_quote.final_payable_vnd, v_quote.discount_vnd, v_quote.deposit_vnd, 0,
    p_voucher_signature, false
  )
  RETURNING * INTO v_order;

  INSERT INTO ntrip_audit_logs (actor_user_id, actor_role, action, target_type, target_id, metadata)
  VALUES (
    p_user_id, 'customer', 'ORDER_CREATED_ATOMIC', 'booking', v_order.booking_ref,
    jsonb_build_object('pilotEnabled', p_pilot_enabled, 'totalPayableVnd', v_order.total_charges_vnd)
  );

  RETURN jsonb_build_object(
    'duplicate', false,
    'orderId', v_order.id,
    'bookingRef', v_order.booking_ref,
    'totalPayableVnd', v_order.total_charges_vnd,
    'orderStatus', v_order.order_status
  );
END;
$$;

-- 6. Email Outbox Idempotency & Provider Delivery Tracking Columns
ALTER TABLE ntrip_email_deliveries
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS provider_event_status TEXT NOT NULL DEFAULT 'NOT_SENT'
    CHECK (provider_event_status IN ('NOT_SENT', 'ACCEPTED_BY_PROVIDER', 'DELIVERED', 'BOUNCED', 'FAILED')),
  ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT now();

-- 7. Defense-in-depth trigger preventing non-admin / non-service-role user role changes
CREATE OR REPLACE FUNCTION ntrip_guard_user_role_change()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
       AND current_user <> 'postgres' THEN
      RAISE EXCEPTION 'INSUFFICIENT_ROLE';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ntrip_users_role_guard ON ntrip_users;
CREATE TRIGGER trg_ntrip_users_role_guard
  BEFORE UPDATE ON ntrip_users
  FOR EACH ROW EXECUTE FUNCTION ntrip_guard_user_role_change();

-- 8. Least-Privilege SECURITY DEFINER RPC Grants (server service_role ONLY)
DO $$
DECLARE
  v_sig TEXT;
BEGIN
  FOR v_sig IN VALUES
    ('ntrip_create_support_ticket_atomic(uuid,text,text,text,text,text,text)'),
    ('ntrip_reply_support_ticket_atomic(uuid,uuid,text,text)'),
    ('ntrip_update_support_ticket_atomic(uuid,uuid,text,text,uuid,text)'),
    ('ntrip_cancel_booking_atomic(text,uuid,text,text,text)'),
    ('ntrip_transition_refund_status_atomic(uuid,uuid,text,text,text,text)'),
    ('ntrip_create_order_with_pilot_check_atomic(uuid,uuid,text,text,text,uuid,text,text,text,text,text,boolean,bigint,bigint,bigint)'),
    ('ntrip_reconcile_unapplied_payments()'),
    ('ntrip_claim_background_job_atomic(text,text,integer)'),
    ('ntrip_complete_background_job_atomic(uuid,text,boolean,integer,text)'),
    ('ntrip_check_pilot_limits_atomic(bigint,bigint,bigint,bigint,bigint)'),
    ('ntrip_get_bi_metrics_summary()'),
    ('ntrip_expire_stale_holds(timestamptz)')
  LOOP
    IF to_regprocedure('public.' || v_sig) IS NOT NULL THEN
      EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM PUBLIC', v_sig);
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM anon', v_sig);
      END IF;
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        EXECUTE format('REVOKE ALL ON FUNCTION public.%s FROM authenticated', v_sig);
      END IF;
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
        EXECUTE format('GRANT EXECUTE ON FUNCTION public.%s TO service_role', v_sig);
      END IF;
    END IF;
  END LOOP;
END;
$$;
