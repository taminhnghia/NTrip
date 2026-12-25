-- =============================================================================
-- NTrip V6.0.1 Migration 0006: Real Backend Persistence, Atomic Cancellation &
-- Refund Engine, Payment Reconciliation, Support Audit History, Durable
-- Background Job Queue, Email Delivery Logs, Pilot Limits & Real BI Metrics.
-- Independent Supabase PostgreSQL project (never shared with NTrip Pro).
-- Never execute 0003_ntrip_seed_dev_only.sql on PRODUCTION.
-- =============================================================================

-- 0. Extend ntrip_role enum cleanly to include 'support' (used by V6.0 RBAC)
ALTER TYPE ntrip_role ADD VALUE IF NOT EXISTS 'support';

-- 1. Support Ticket Audit History & Authoritative Atomic RPCs
CREATE TABLE IF NOT EXISTS ntrip_support_ticket_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id UUID NOT NULL REFERENCES ntrip_support_tickets(id) ON DELETE CASCADE,
  actor_user_id UUID REFERENCES ntrip_users(id) ON DELETE SET NULL,
  actor_role TEXT NOT NULL,
  event_type TEXT NOT NULL CHECK (event_type IN ('CREATED', 'REPLIED', 'STATUS_CHANGED', 'ASSIGNED', 'RESOLVED', 'ESCALATED')),
  previous_status TEXT,
  new_status TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ntrip_ticket_hist_ticket ON ntrip_support_ticket_history(ticket_id, created_at ASC);

ALTER TABLE ntrip_support_ticket_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ticket_history_read ON ntrip_support_ticket_history;
CREATE POLICY ticket_history_read ON ntrip_support_ticket_history FOR SELECT
  USING (
    ntrip_is_admin()
    OR ntrip_current_role()::text = 'support'
    OR ticket_id IN (SELECT id FROM ntrip_support_tickets WHERE user_id = auth.uid())
  );

DROP TRIGGER IF EXISTS trg_ntrip_ticket_history_immutable ON ntrip_support_ticket_history;
CREATE TRIGGER trg_ntrip_ticket_history_immutable
  BEFORE UPDATE OR DELETE ON ntrip_support_ticket_history
  FOR EACH ROW EXECUTE FUNCTION ntrip_prevent_mutation();

-- Prevent customers from modifying other users' tickets or inserting forged replies
DROP POLICY IF EXISTS ticket_msgs_insert_own ON ntrip_support_messages;
CREATE POLICY ticket_msgs_insert_own ON ntrip_support_messages FOR INSERT
  WITH CHECK (
    author_user_id = auth.uid()
    AND (
      (is_staff_reply = false AND ticket_id IN (SELECT id FROM ntrip_support_tickets WHERE user_id = auth.uid()))
      OR (is_staff_reply = true AND (ntrip_is_admin() OR ntrip_current_role()::text = 'support'))
    )
  );

CREATE OR REPLACE FUNCTION ntrip_create_support_ticket_atomic(
  p_user_id UUID,
  p_actor_role TEXT,
  p_category TEXT,
  p_priority TEXT,
  p_subject TEXT,
  p_description TEXT,
  p_booking_ref TEXT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_order_id UUID := NULL;
  v_order_owner UUID := NULL;
  v_ticket_number TEXT;
  v_ticket ntrip_support_tickets%ROWTYPE;
BEGIN
  IF p_booking_ref IS NOT NULL AND length(trim(p_booking_ref)) > 0 THEN
    SELECT id, user_id INTO v_order_id, v_order_owner
      FROM ntrip_master_orders
     WHERE booking_ref = trim(p_booking_ref);
    IF NOT FOUND THEN
      RAISE EXCEPTION 'BOOKING_NOT_FOUND';
    END IF;
    IF p_actor_role NOT IN ('admin', 'super_admin', 'support') AND v_order_owner IS DISTINCT FROM p_user_id THEN
      RAISE EXCEPTION 'BOOKING_OWNERSHIP_MISMATCH';
    END IF;
  END IF;

  v_ticket_number := 'NTR-SUP-' || upper(substring(encode(gen_random_bytes(4), 'hex') from 1 for 8));

  INSERT INTO ntrip_support_tickets (
    ticket_number, user_id, master_order_id, category, priority, status, subject, description
  )
  VALUES (
    v_ticket_number, p_user_id, v_order_id, p_category, p_priority, 'OPEN', p_subject, p_description
  )
  RETURNING * INTO v_ticket;

  INSERT INTO ntrip_support_ticket_history (
    ticket_id, actor_user_id, actor_role, event_type, previous_status, new_status, note
  )
  VALUES (
    v_ticket.id, p_user_id, p_actor_role, 'CREATED', NULL, 'OPEN', 'Ticket created'
  );

  INSERT INTO ntrip_audit_logs (actor_user_id, actor_role, action, target_type, target_id, metadata)
  VALUES (
    p_user_id, p_actor_role, 'SUPPORT_TICKET_CREATED', 'support_ticket', v_ticket.ticket_number,
    jsonb_build_object('category', p_category, 'priority', p_priority, 'bookingRef', p_booking_ref)
  );

  RETURN jsonb_build_object(
    'id', v_ticket.id,
    'ticketNumber', v_ticket.ticket_number,
    'status', v_ticket.status,
    'category', v_ticket.category,
    'priority', v_ticket.priority,
    'subject', v_ticket.subject,
    'description', v_ticket.description,
    'masterOrderId', v_ticket.master_order_id,
    'createdAtIso', v_ticket.created_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION ntrip_reply_support_ticket_atomic(
  p_ticket_id UUID,
  p_actor_user_id UUID,
  p_actor_role TEXT,
  p_body TEXT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_ticket ntrip_support_tickets%ROWTYPE;
  v_is_staff BOOLEAN := p_actor_role IN ('support', 'admin', 'super_admin');
  v_new_status TEXT;
  v_msg ntrip_support_messages%ROWTYPE;
BEGIN
  SELECT * INTO v_ticket FROM ntrip_support_tickets WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TICKET_NOT_FOUND';
  END IF;
  IF NOT v_is_staff AND v_ticket.user_id <> p_actor_user_id THEN
    RAISE EXCEPTION 'TICKET_ACCESS_DENIED';
  END IF;

  INSERT INTO ntrip_support_messages (ticket_id, author_user_id, is_staff_reply, body)
  VALUES (p_ticket_id, p_actor_user_id, v_is_staff, p_body)
  RETURNING * INTO v_msg;

  v_new_status := CASE
    WHEN v_is_staff AND v_ticket.status = 'OPEN' THEN 'IN_REVIEW'
    WHEN v_is_staff THEN 'WAITING_CUSTOMER'
    WHEN NOT v_is_staff AND v_ticket.status = 'WAITING_CUSTOMER' THEN 'IN_REVIEW'
    ELSE v_ticket.status
  END;

  UPDATE ntrip_support_tickets
     SET status = v_new_status, updated_at = now()
   WHERE id = p_ticket_id;

  INSERT INTO ntrip_support_ticket_history (
    ticket_id, actor_user_id, actor_role, event_type, previous_status, new_status, note
  )
  VALUES (
    p_ticket_id, p_actor_user_id, p_actor_role, 'REPLIED', v_ticket.status, v_new_status,
    CASE WHEN v_is_staff THEN 'Staff reply posted' ELSE 'Customer reply posted' END
  );

  RETURN jsonb_build_object(
    'messageId', v_msg.id,
    'ticketId', p_ticket_id,
    'isStaffReply', v_is_staff,
    'ticketStatus', v_new_status,
    'createdAtIso', v_msg.created_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION ntrip_update_support_ticket_atomic(
  p_ticket_id UUID,
  p_actor_user_id UUID,
  p_actor_role TEXT,
  p_new_status TEXT DEFAULT NULL,
  p_assigned_admin_id UUID DEFAULT NULL,
  p_resolution_note TEXT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_ticket ntrip_support_tickets%ROWTYPE;
  v_next_status TEXT;
  v_event TEXT := 'STATUS_CHANGED';
BEGIN
  IF p_actor_role NOT IN ('support', 'admin', 'super_admin') THEN
    RAISE EXCEPTION 'INSUFFICIENT_ROLE';
  END IF;

  SELECT * INTO v_ticket FROM ntrip_support_tickets WHERE id = p_ticket_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'TICKET_NOT_FOUND';
  END IF;

  v_next_status := COALESCE(p_new_status, v_ticket.status);
  IF v_next_status NOT IN ('OPEN', 'IN_REVIEW', 'WAITING_CUSTOMER', 'RESOLVED', 'CLOSED') THEN
    RAISE EXCEPTION 'INVALID_TICKET_STATUS';
  END IF;
  IF v_next_status = 'RESOLVED' THEN
    v_event := 'RESOLVED';
  ELSIF p_assigned_admin_id IS NOT NULL AND p_assigned_admin_id IS DISTINCT FROM v_ticket.assigned_admin_id THEN
    v_event := 'ASSIGNED';
  END IF;

  UPDATE ntrip_support_tickets
     SET status = v_next_status,
         assigned_admin_id = COALESCE(p_assigned_admin_id, assigned_admin_id),
         resolution_note = COALESCE(p_resolution_note, resolution_note),
         updated_at = now()
   WHERE id = p_ticket_id;

  INSERT INTO ntrip_support_ticket_history (
    ticket_id, actor_user_id, actor_role, event_type, previous_status, new_status, note
  )
  VALUES (
    p_ticket_id, p_actor_user_id, p_actor_role, v_event, v_ticket.status, v_next_status,
    COALESCE(p_resolution_note, 'Updated by support operations')
  );

  INSERT INTO ntrip_audit_logs (actor_user_id, actor_role, action, target_type, target_id, metadata)
  VALUES (
    p_actor_user_id, p_actor_role, 'SUPPORT_TICKET_UPDATED', 'support_ticket', v_ticket.ticket_number,
    jsonb_build_object('fromStatus', v_ticket.status, 'toStatus', v_next_status, 'assignedAdminId', p_assigned_admin_id)
  );

  RETURN jsonb_build_object(
    'id', v_ticket.id,
    'ticketNumber', v_ticket.ticket_number,
    'status', v_next_status,
    'assignedAdminId', COALESCE(p_assigned_admin_id, v_ticket.assigned_admin_id),
    'resolutionNote', COALESCE(p_resolution_note, v_ticket.resolution_note)
  );
END;
$$;

-- 2. Authoritative Cancellation & Refund Engine (Atomic + Idempotent)
ALTER TABLE ntrip_refunds
  ADD COLUMN IF NOT EXISTS idempotency_key TEXT UNIQUE;
ALTER TABLE ntrip_refunds
  ADD COLUMN IF NOT EXISTS provider_refund_ref TEXT;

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
  -- Idempotency check first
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

  -- Authoritative policy & earliest start time strictly from PostgreSQL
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

  v_refund_status := CASE WHEN v_refund_vnd > 0 THEN 'REQUESTED' ELSE 'COMPLETED' END;

  -- Release confirmed & active inventory blocks belonging to this order's hold or booking ref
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
    master_order_id, amount_vnd, status, reason, requested_by, idempotency_key,
    completed_at
  )
  VALUES (
    v_order.id, v_refund_vnd, v_refund_status, p_reason, p_actor_user_id, p_idempotency_key,
    CASE WHEN v_refund_vnd = 0 THEN now() ELSE NULL END
  )
  RETURNING id INTO v_refund_id;

  -- Append immutable ledger entry when a monetary refund request is generated
  IF v_refund_vnd > 0 THEN
    SELECT entry_hash INTO v_prev_hash
      FROM ntrip_ledger_entries
     ORDER BY sequence_no DESC
     LIMIT 1;
    v_prev_hash := COALESCE(v_prev_hash, 'GENESIS');
    v_entry_hash := encode(digest(v_prev_hash || '|' || p_idempotency_key || '|REFUND_ISSUED|' || v_refund_vnd::text, 'sha256'), 'hex');

    INSERT INTO ntrip_ledger_entries (
      master_order_id, entry_type, amount_vnd, direction, idempotency_key, prev_hash, entry_hash, metadata
    )
    VALUES (
      v_order.id, 'REFUND_ISSUED', v_refund_vnd, 'DEBIT', 'refund:' || p_idempotency_key,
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
        THEN 'Your refund request of ' || v_refund_vnd::text || ' VND is pending finance review.'
        ELSE 'Cancellation recorded with no monetary refund due under policy ' || v_policy || '.'
      END,
      'QUEUED'
    );
  END IF;

  INSERT INTO ntrip_audit_logs (actor_user_id, actor_role, action, target_type, target_id, metadata)
  VALUES (
    p_actor_user_id, p_actor_role, 'BOOKING_CANCELLED_ATOMIC', 'booking', v_order.booking_ref,
    jsonb_build_object('policy', v_policy, 'refundVnd', v_refund_vnd, 'refundId', v_refund_id, 'collectedVnd', v_order.total_collected_vnd)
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

-- 3. Payment Reconciliation RPC (repairs valid webhooks not yet reflected on orders)
CREATE OR REPLACE FUNCTION ntrip_reconcile_unapplied_payments()
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_reconciled INTEGER := 0;
  v_row RECORD;
BEGIN
  FOR v_row IN
    SELECT e.provider_order_code, p.id AS payment_id, p.master_order_id, p.amount_vnd
      FROM ntrip_payment_webhook_events e
      JOIN ntrip_payments p ON p.provider_order_code = e.provider_order_code
      JOIN ntrip_master_orders mo ON mo.id = p.master_order_id
     WHERE e.signature_valid = true
       AND (p.status <> 'PAID' OR mo.payment_status = 'UNPAID')
     FOR UPDATE OF p, mo SKIP LOCKED
  LOOP
    UPDATE ntrip_payments SET status = 'PAID', paid_at = COALESCE(paid_at, now()) WHERE id = v_row.payment_id;
    UPDATE ntrip_master_orders
       SET payment_status = 'PAID',
           order_status = CASE WHEN order_status = 'PENDING_PAYMENT' THEN 'CONFIRMED' ELSE order_status END,
           total_collected_vnd = GREATEST(total_collected_vnd, v_row.amount_vnd),
           updated_at = now()
     WHERE id = v_row.master_order_id;
    v_reconciled := v_reconciled + 1;
  END LOOP;

  RETURN jsonb_build_object('reconciledCount', v_reconciled, 'checkedAtIso', now());
END;
$$;

-- 4. Durable Background Job Queue, Locking, Exponential Backoff & Dead-Letter
ALTER TABLE ntrip_background_jobs
  ADD COLUMN IF NOT EXISTS locked_by TEXT,
  ADD COLUMN IF NOT EXISTS lock_expires_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS retry_count INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS max_retries INTEGER NOT NULL DEFAULT 3;

CREATE TABLE IF NOT EXISTS ntrip_job_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_name TEXT NOT NULL,
  worker_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('RUNNING', 'OK', 'FAILED', 'DEAD_LETTER')),
  processed_count INTEGER NOT NULL DEFAULT 0,
  error_code TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  finished_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_ntrip_job_runs_name ON ntrip_job_runs(job_name, started_at DESC);

CREATE TABLE IF NOT EXISTS ntrip_job_dead_letter (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_name TEXT NOT NULL,
  run_id UUID REFERENCES ntrip_job_runs(id) ON DELETE SET NULL,
  error_code TEXT NOT NULL,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE ntrip_job_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE ntrip_job_dead_letter ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS job_runs_admin_read ON ntrip_job_runs;
CREATE POLICY job_runs_admin_read ON ntrip_job_runs FOR SELECT USING (ntrip_is_admin());
DROP POLICY IF EXISTS job_dlq_admin_read ON ntrip_job_dead_letter;
CREATE POLICY job_dlq_admin_read ON ntrip_job_dead_letter FOR SELECT USING (ntrip_is_admin());

CREATE OR REPLACE FUNCTION ntrip_claim_background_job_atomic(
  p_job_name TEXT,
  p_worker_id TEXT,
  p_lock_seconds INTEGER DEFAULT 120
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_job ntrip_background_jobs%ROWTYPE;
  v_run_id UUID;
BEGIN
  INSERT INTO ntrip_background_jobs (job_name, last_status, updated_at)
  VALUES (p_job_name, 'PAUSED', now())
  ON CONFLICT (job_name) DO NOTHING;

  SELECT * INTO v_job FROM ntrip_background_jobs WHERE job_name = p_job_name FOR UPDATE;
  IF v_job.last_status = 'RUNNING' AND v_job.lock_expires_at IS NOT NULL AND v_job.lock_expires_at > now() THEN
    RETURN jsonb_build_object('claimed', false, 'reason', 'ALREADY_LOCKED');
  END IF;
  IF v_job.next_run_at IS NOT NULL AND v_job.next_run_at > now() AND v_job.last_status = 'FAILED' THEN
    RETURN jsonb_build_object('claimed', false, 'reason', 'BACKOFF_ACTIVE', 'nextRunAt', v_job.next_run_at);
  END IF;

  UPDATE ntrip_background_jobs
     SET last_status = 'RUNNING',
         locked_by = p_worker_id,
         lock_expires_at = now() + make_interval(secs => GREATEST(30, LEAST(p_lock_seconds, 600))),
         updated_at = now()
   WHERE job_name = p_job_name;

  INSERT INTO ntrip_job_runs (job_name, worker_id, status)
  VALUES (p_job_name, p_worker_id, 'RUNNING')
  RETURNING id INTO v_run_id;

  RETURN jsonb_build_object('claimed', true, 'runId', v_run_id, 'retryCount', v_job.retry_count);
END;
$$;

CREATE OR REPLACE FUNCTION ntrip_complete_background_job_atomic(
  p_run_id UUID,
  p_job_name TEXT,
  p_succeeded BOOLEAN,
  p_processed_count INTEGER DEFAULT 0,
  p_error_code TEXT DEFAULT NULL
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_job ntrip_background_jobs%ROWTYPE;
  v_next_retries INTEGER;
  v_backoff_sec INTEGER;
  v_dead BOOLEAN := false;
BEGIN
  SELECT * INTO v_job FROM ntrip_background_jobs WHERE job_name = p_job_name FOR UPDATE;
  IF p_succeeded THEN
    UPDATE ntrip_job_runs SET status = 'OK', processed_count = p_processed_count, finished_at = now() WHERE id = p_run_id;
    UPDATE ntrip_background_jobs
       SET last_status = 'OK', last_run_at = now(), next_run_at = now() + interval '5 minutes',
           locked_by = NULL, lock_expires_at = NULL, retry_count = 0, last_error_code = NULL, updated_at = now()
     WHERE job_name = p_job_name;
    RETURN jsonb_build_object('status', 'OK', 'deadLetter', false);
  END IF;

  v_next_retries := COALESCE(v_job.retry_count, 0) + 1;
  v_dead := v_next_retries >= COALESCE(v_job.max_retries, 3);
  v_backoff_sec := LEAST(3600, (30 * power(2, v_next_retries))::integer);

  UPDATE ntrip_job_runs
     SET status = CASE WHEN v_dead THEN 'DEAD_LETTER' ELSE 'FAILED' END,
         processed_count = p_processed_count,
         error_code = p_error_code,
         finished_at = now()
   WHERE id = p_run_id;

  IF v_dead THEN
    INSERT INTO ntrip_job_dead_letter (job_name, run_id, error_code)
    VALUES (p_job_name, p_run_id, COALESCE(p_error_code, 'UNKNOWN_ERROR'));
  END IF;

  UPDATE ntrip_background_jobs
     SET last_status = CASE WHEN v_dead THEN 'PAUSED' ELSE 'FAILED' END,
         last_run_at = now(),
         next_run_at = CASE WHEN v_dead THEN NULL ELSE now() + make_interval(secs => v_backoff_sec) END,
         locked_by = NULL, lock_expires_at = NULL,
         retry_count = v_next_retries,
         last_error_code = p_error_code,
         updated_at = now()
   WHERE job_name = p_job_name;

  RETURN jsonb_build_object('status', CASE WHEN v_dead THEN 'DEAD_LETTER' ELSE 'FAILED' END, 'deadLetter', v_dead, 'retryCount', v_next_retries);
END;
$$;

-- 5. Durable Transactional Email Delivery Logs
CREATE TABLE IF NOT EXISTS ntrip_email_deliveries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES ntrip_users(id) ON DELETE SET NULL,
  template_key TEXT NOT NULL,
  recipient_masked TEXT NOT NULL,
  locale TEXT NOT NULL CHECK (locale IN ('vi', 'en', 'zh', 'ja')),
  delivery_status TEXT NOT NULL CHECK (delivery_status IN ('QUEUED', 'SENT', 'FAILED', 'FALLBACK_LOGGED')),
  provider_message_id TEXT,
  attempts INTEGER NOT NULL DEFAULT 1,
  error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ntrip_email_deliv_status ON ntrip_email_deliveries(delivery_status, created_at DESC);

ALTER TABLE ntrip_email_deliveries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS email_deliv_admin_read ON ntrip_email_deliveries;
CREATE POLICY email_deliv_admin_read ON ntrip_email_deliveries FOR SELECT
  USING (ntrip_is_admin() OR user_id = auth.uid());

-- 6. Atomic Commercial Pilot Daily Volume & Promo Budget Check
CREATE OR REPLACE FUNCTION ntrip_check_pilot_limits_atomic(
  p_order_total_vnd BIGINT,
  p_promo_discount_vnd BIGINT,
  p_max_single_vnd BIGINT,
  p_max_daily_vnd BIGINT,
  p_promo_cap_vnd BIGINT
)
RETURNS JSONB LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_today_volume BIGINT := 0;
  v_total_promo BIGINT := 0;
BEGIN
  -- Serialize cumulative pilot checks with a transaction-scoped advisory lock
  PERFORM pg_advisory_xact_lock(601001);

  IF p_order_total_vnd > p_max_single_vnd THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'SINGLE_ORDER_CAP_EXCEEDED');
  END IF;

  SELECT COALESCE(SUM(total_charges_vnd), 0) INTO v_today_volume
    FROM ntrip_master_orders
   WHERE is_demo = false
     AND order_status <> 'CANCELLED'
     AND created_at >= date_trunc('day', now());

  IF v_today_volume + p_order_total_vnd > p_max_daily_vnd THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'DAILY_VOLUME_CAP_EXCEEDED', 'currentDailyVolumeVnd', v_today_volume);
  END IF;

  SELECT COALESCE(SUM(discount_applied_vnd), 0) INTO v_total_promo
    FROM ntrip_promotion_redemptions;

  IF p_promo_discount_vnd > 0 AND v_total_promo + p_promo_discount_vnd > p_promo_cap_vnd THEN
    RETURN jsonb_build_object('allowed', false, 'reason', 'PROMO_BUDGET_CAP_EXCEEDED', 'currentPromoSpendVnd', v_total_promo);
  END IF;

  RETURN jsonb_build_object(
    'allowed', true,
    'currentDailyVolumeVnd', v_today_volume,
    'currentPromoSpendVnd', v_total_promo
  );
END;
$$;

-- 7. Real Database-Backed Executive BI Metrics RPC (strictly non-demo records)
CREATE OR REPLACE FUNCTION ntrip_get_bi_metrics_summary()
RETURNS JSONB LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_gbv BIGINT := 0;
  v_collected BIGINT := 0;
  v_refunded BIGINT := 0;
  v_platform_fee BIGINT := 0;
  v_total_orders BIGINT := 0;
  v_confirmed BIGINT := 0;
  v_completed BIGINT := 0;
  v_cancelled BIGINT := 0;
  v_unique_customers BIGINT := 0;
  v_repeat_customers BIGINT := 0;
BEGIN
  SELECT
    COALESCE(SUM(total_charges_vnd) FILTER (WHERE order_status IN ('CONFIRMED', 'COMPLETED')), 0),
    COALESCE(SUM(total_collected_vnd), 0),
    COUNT(*),
    COUNT(*) FILTER (WHERE order_status = 'CONFIRMED'),
    COUNT(*) FILTER (WHERE order_status = 'COMPLETED'),
    COUNT(*) FILTER (WHERE order_status = 'CANCELLED'),
    COUNT(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL)
  INTO v_gbv, v_collected, v_total_orders, v_confirmed, v_completed, v_cancelled, v_unique_customers
  FROM ntrip_master_orders
  WHERE is_demo = false;

  SELECT COALESCE(SUM(amount_vnd), 0) INTO v_refunded
    FROM ntrip_refunds
   WHERE status IN ('APPROVED', 'PROCESSING', 'COMPLETED');

  SELECT COALESCE(SUM(amount_vnd), 0) INTO v_platform_fee
    FROM ntrip_ledger_entries
   WHERE entry_type = 'PLATFORM_FEE';

  SELECT COUNT(*) INTO v_repeat_customers FROM (
    SELECT user_id FROM ntrip_master_orders
     WHERE is_demo = false AND user_id IS NOT NULL
     GROUP BY user_id HAVING COUNT(*) >= 2
  ) r;

  RETURN jsonb_build_object(
    'gbvVnd', v_gbv,
    'netPlatformRevenueVnd', GREATEST(0, v_platform_fee - v_refunded),
    'confirmedBookings', v_confirmed,
    'completedBookings', v_completed,
    'cancellationRatePct', CASE WHEN v_total_orders > 0 THEN round((v_cancelled::numeric / v_total_orders) * 100, 1) ELSE 0 END,
    'refundRatePct', CASE WHEN v_collected > 0 THEN round((v_refunded::numeric / v_collected) * 100, 1) ELSE 0 END,
    'averageBookingValueVnd', CASE WHEN v_total_orders > 0 THEN v_gbv / v_total_orders ELSE 0 END,
    'conversionRatePct', 0,
    'repeatBookingRatePct', CASE WHEN v_unique_customers > 0 THEN round((v_repeat_customers::numeric / v_unique_customers) * 100, 1) ELSE 0 END,
    'outstandingLiabilitiesVnd', GREATEST(0, v_collected - v_platform_fee - v_refunded)
  );
END;
$$;
