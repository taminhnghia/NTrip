-- =============================================================================
-- NTRIP V8.0 UNIFIED — ONE_TIME_DATABASE_UPGRADE (Step 2 of 3)
-- CONSOLIDATED, NON-DESTRUCTIVE, IDEMPOTENT, TRANSACTIONAL UPGRADE SQL
-- Target: https://owocufgyidzxssqkwyad.supabase.co
--
-- IMPORTANT — DO NOT RUN ON PRODUCTION WITHOUT:
--   1. Manual Supabase backup snapshot confirmed.
--   2. Step 1 (01_READONLY_COMPATIBILITY_CHECK.sql) reviewed.
--   3. Written owner approval from TIM.
--
-- Safety guarantees:
--   - Single atomic transaction (BEGIN ... COMMIT) with automatic ROLLBACK on any error.
--   - ZERO DROP TABLE, ZERO TRUNCATE, ZERO DELETE, ZERO reset, ZERO data overwritten.
--   - ZERO auto-opened public access (all new tables revoke PUBLIC/anon/authenticated).
--   - Safely skips PostGIS (optional 0009) when unavailable; app uses Haversine fallback.
--   - Fixes 0010 vs 0001 collision on ntrip_organizations & ntrip_branches.
--   - Fixes 0008 table-name mismatch (ntrip_rewards_ledger vs ntrip_reward_points_ledger).
--   - Safe to re-run repeatedly (100% idempotent).
-- =============================================================================

BEGIN;

SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';

-- -----------------------------------------------------------------------------
-- 0. PRECONDITION CHECKS (Fail fast & rollback before changing anything)
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF to_regclass('supabase_migrations.schema_migrations') IS NULL THEN
    RAISE NOTICE 'supabase_migrations.schema_migrations does not exist (expected on manually initialized project); proceeding via live schema introspection.';
  END IF;

  IF to_regclass('public.ntrip_users') IS NULL
     OR to_regclass('public.ntrip_organizations') IS NULL
     OR to_regclass('public.ntrip_branches') IS NULL
     OR to_regclass('public.ntrip_rewards_ledger') IS NULL
     OR to_regclass('public.ntrip_payment_webhook_events') IS NULL THEN
    RAISE EXCEPTION 'PRECONDITION_FAILED: Required legacy NTrip tables missing. Aborting to protect database.';
  END IF;

  IF to_regtype('public.ntrip_role') IS NULL THEN
    RAISE EXCEPTION 'PRECONDITION_FAILED: Enum public.ntrip_role missing. Aborting.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'ntrip_organizations' AND column_name = 'id'
  ) OR NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'ntrip_branches' AND column_name = 'organization_id'
  ) THEN
    RAISE EXCEPTION 'PRECONDITION_FAILED: Unexpected legacy schema for ntrip_organizations or ntrip_branches.';
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. ADDITIVE UPGRADE ON EXISTING 0001 TABLES (preserves ALL legacy columns & rows)
--    Fixes 0010 collision where CREATE TABLE IF NOT EXISTS skipped new columns.
-- -----------------------------------------------------------------------------
ALTER TABLE public.ntrip_organizations
  ADD COLUMN IF NOT EXISTS industry_code TEXT NOT NULL DEFAULT 'IND-01',
  ADD COLUMN IF NOT EXISTS template_id TEXT,
  ADD COLUMN IF NOT EXISTS data_provenance TEXT NOT NULL DEFAULT 'LIVE_PILOT',
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Asia/Ho_Chi_Minh';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_ntrip_orgs_data_provenance'
      AND conrelid = 'public.ntrip_organizations'::regclass
  ) THEN
    ALTER TABLE public.ntrip_organizations
      ADD CONSTRAINT chk_ntrip_orgs_data_provenance
      CHECK (data_provenance IN ('SYNTHETIC_EXPERIENCE', 'LIVE_PILOT', 'COMMERCIAL'));
  END IF;
END;
$$;

ALTER TABLE public.ntrip_branches
  ADD COLUMN IF NOT EXISTS code TEXT,
  ADD COLUMN IF NOT EXISTS operating_hours JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS data_provenance TEXT NOT NULL DEFAULT 'LIVE_PILOT';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'chk_ntrip_branches_data_provenance'
      AND conrelid = 'public.ntrip_branches'::regclass
  ) THEN
    ALTER TABLE public.ntrip_branches
      ADD CONSTRAINT chk_ntrip_branches_data_provenance
      CHECK (data_provenance IN ('SYNTHETIC_EXPERIENCE', 'LIVE_PILOT', 'COMMERCIAL'));
  END IF;
END;
$$;

CREATE INDEX IF NOT EXISTS idx_ntrip_orgs_provenance
  ON public.ntrip_organizations (data_provenance);
CREATE INDEX IF NOT EXISTS idx_ntrip_branches_org
  ON public.ntrip_branches (organization_id);
CREATE INDEX IF NOT EXISTS idx_ntrip_branches_provenance
  ON public.ntrip_branches (data_provenance);
CREATE UNIQUE INDEX IF NOT EXISTS idx_ntrip_branches_org_code
  ON public.ntrip_branches (organization_id, code)
  WHERE code IS NOT NULL;

-- Ensure RLS stays enabled on existing legacy foundation tables (no policy widening)
ALTER TABLE public.ntrip_organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ntrip_branches ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- 2. CREATE TRULY MISSING V8.0 UNIFIED TABLES (0010 — 3 new tables)
--    Total public tables after upgrade: 54 legacy + 3 new = 57 tables.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.ntrip_business_templates (
  id TEXT PRIMARY KEY,
  industry_code TEXT NOT NULL,
  cluster TEXT NOT NULL,
  tier TEXT NOT NULL CHECK (tier IN ('starter', 'growth')),
  name_en TEXT NOT NULL,
  name_vi TEXT NOT NULL,
  storefront_layout TEXT NOT NULL,
  config JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ntrip_integration_outbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL UNIQUE,
  event_type TEXT NOT NULL,
  tenant_id TEXT NOT NULL,
  correlation_id TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  status TEXT NOT NULL DEFAULT 'PENDING'
    CHECK (status IN ('PENDING', 'DELIVERED', 'FAILED', 'DEAD_LETTER')),
  attempt_count INTEGER NOT NULL DEFAULT 0 CHECK (attempt_count >= 0),
  max_attempts INTEGER NOT NULL DEFAULT 6 CHECK (max_attempts >= 1),
  next_retry_at TIMESTAMPTZ,
  last_error_code TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.ntrip_integration_inbox (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id TEXT NOT NULL,
  source_system TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  nonce_key TEXT UNIQUE,
  signature_verified BOOLEAN NOT NULL DEFAULT FALSE,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ntrip_outbox_status
  ON public.ntrip_integration_outbox (status, next_retry_at);
CREATE INDEX IF NOT EXISTS idx_ntrip_inbox_received_at
  ON public.ntrip_integration_inbox (received_at);

-- Strict fail-closed RLS & least-privilege grants (NO auto-opened anon/authenticated access)
ALTER TABLE public.ntrip_business_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ntrip_integration_outbox ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ntrip_integration_inbox ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.ntrip_business_templates FROM PUBLIC;
REVOKE ALL ON TABLE public.ntrip_integration_outbox FROM PUBLIC;
REVOKE ALL ON TABLE public.ntrip_integration_inbox FROM PUBLIC;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE public.ntrip_business_templates FROM anon;
    REVOKE ALL ON TABLE public.ntrip_integration_outbox FROM anon;
    REVOKE ALL ON TABLE public.ntrip_integration_inbox FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE public.ntrip_business_templates FROM authenticated;
    REVOKE ALL ON TABLE public.ntrip_integration_outbox FROM authenticated;
    REVOKE ALL ON TABLE public.ntrip_integration_inbox FROM authenticated;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN
    GRANT ALL ON TABLE public.ntrip_business_templates TO service_role;
    GRANT ALL ON TABLE public.ntrip_integration_outbox TO service_role;
    GRANT ALL ON TABLE public.ntrip_integration_inbox TO service_role;
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 3. DURABLE ATOMIC WEBHOOK REPLAY RPC (0011 — hardened search_path & validation)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.ntrip_record_integration_webhook_atomic(
  p_event_id TEXT,
  p_source_system TEXT,
  p_idempotency_key TEXT,
  p_nonce_key TEXT,
  p_signature_verified BOOLEAN
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_existing_id UUID;
BEGIN
  IF p_signature_verified IS DISTINCT FROM TRUE THEN
    RAISE EXCEPTION 'SIGNATURE_NOT_VERIFIED';
  END IF;

  IF p_event_id IS NULL OR length(btrim(p_event_id)) < 3
     OR p_source_system IS NULL OR length(btrim(p_source_system)) < 2
     OR p_idempotency_key IS NULL OR length(btrim(p_idempotency_key)) < 3 THEN
    RAISE EXCEPTION 'INVALID_WEBHOOK_ARGUMENT';
  END IF;

  IF p_nonce_key IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.ntrip_integration_inbox WHERE nonce_key = p_nonce_key
  ) THEN
    RETURN jsonb_build_object('accepted', FALSE, 'duplicate', TRUE, 'reason', 'REPLAY_NONCE');
  END IF;

  SELECT id INTO v_existing_id
  FROM public.ntrip_integration_inbox
  WHERE idempotency_key = p_idempotency_key;

  IF v_existing_id IS NOT NULL THEN
    RETURN jsonb_build_object('accepted', FALSE, 'duplicate', TRUE, 'reason', 'DUPLICATE_IDEMPOTENCY_KEY');
  END IF;

  INSERT INTO public.ntrip_integration_inbox (
    event_id,
    source_system,
    idempotency_key,
    nonce_key,
    signature_verified
  )
  VALUES (
    btrim(p_event_id),
    btrim(p_source_system),
    btrim(p_idempotency_key),
    CASE WHEN p_nonce_key IS NULL THEN NULL ELSE btrim(p_nonce_key) END,
    TRUE
  );

  RETURN jsonb_build_object('accepted', TRUE, 'duplicate', FALSE, 'reason', 'RECORDED');
EXCEPTION
  WHEN unique_violation THEN
    RETURN jsonb_build_object('accepted', FALSE, 'duplicate', TRUE, 'reason', 'UNIQUE_VIOLATION');
END;
$$;

-- -----------------------------------------------------------------------------
-- 4. IDEMPOTENT RBAC, TRIGGER & PRIVILEGED RPC HARDENING (0008 sync + bugfix)
-- -----------------------------------------------------------------------------
-- 4a. Defense-in-depth INSERT role guard on public.ntrip_users
CREATE OR REPLACE FUNCTION public.ntrip_guard_user_role_insert()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM 'customer'::public.ntrip_role THEN
    IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
       AND current_user NOT IN ('postgres', 'supabase_admin') THEN
      RAISE EXCEPTION 'INSUFFICIENT_ROLE';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ntrip_users_role_insert_guard ON public.ntrip_users;
CREATE TRIGGER trg_ntrip_users_role_insert_guard
  BEFORE INSERT ON public.ntrip_users
  FOR EACH ROW EXECUTE FUNCTION public.ntrip_guard_user_role_insert();

-- 4b. Strengthen UPDATE policy on public.ntrip_users (prevent role & email_verified tampering)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'ntrip_users' AND policyname = 'users_update_own'
  ) THEN
    DROP POLICY users_update_own ON public.ntrip_users;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'ntrip_users' AND column_name = 'email_verified'
  ) THEN
    CREATE POLICY users_update_own ON public.ntrip_users FOR UPDATE
      USING (id = auth.uid())
      WITH CHECK (
        id = auth.uid()
        AND role = (SELECT u.role FROM public.ntrip_users u WHERE u.id = auth.uid())
        AND email_verified = (SELECT u.email_verified FROM public.ntrip_users u WHERE u.id = auth.uid())
      );
  ELSE
    CREATE POLICY users_update_own ON public.ntrip_users FOR UPDATE
      USING (id = auth.uid())
      WITH CHECK (
        id = auth.uid()
        AND role = (SELECT u.role FROM public.ntrip_users u WHERE u.id = auth.uid())
      );
  END IF;
END;
$$;

-- 4c. Ensure RLS stays enabled on real ledger & webhook tables (fixes 0008 table name)
ALTER TABLE public.ntrip_rewards_ledger ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ntrip_payment_webhook_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'ntrip_rewards_ledger'
      AND policyname IN ('rewards_ledger_own_read', 'rewards_ledger_select_own')
  ) THEN
    CREATE POLICY rewards_ledger_own_read ON public.ntrip_rewards_ledger FOR SELECT
      USING (user_id = auth.uid() OR public.ntrip_is_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'ntrip_payment_webhook_events'
      AND policyname = 'webhook_events_admin_read'
  ) THEN
    CREATE POLICY webhook_events_admin_read ON public.ntrip_payment_webhook_events FOR SELECT
      USING (public.ntrip_is_admin() OR public.ntrip_current_role() = 'finance');
  END IF;
END;
$$;

-- 4d. Explicitly REVOKE PUBLIC/anon/authenticated and GRANT ONLY service_role
--     on ALL privileged atomic RPCs present in public (0007 + 0008 + 0011).
DO $$
DECLARE
  v_sig TEXT;
BEGIN
  FOR v_sig IN VALUES
    ('ntrip_create_hold_atomic(uuid,uuid,timestamptz,timestamptz,text,integer)'),
    ('ntrip_earn_reward_points_atomic(uuid,text,integer,uuid,text)'),
    ('ntrip_record_payment_webhook_atomic(text,bigint,bigint,text,boolean,jsonb)'),
    ('ntrip_redeem_promotion_atomic(text,uuid,uuid,bigint)'),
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
    ('ntrip_expire_stale_holds(timestamptz)'),
    ('ntrip_record_integration_webhook_atomic(text,text,text,text,boolean)')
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

-- -----------------------------------------------------------------------------
-- 5. OPTIONAL POSTGIS (0009) — Intentionally NOT forced on production
-- -----------------------------------------------------------------------------
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'postgis') THEN
    RAISE NOTICE 'PostGIS already installed; no changes made.';
  ELSE
    RAISE NOTICE 'PostGIS not installed (expected); skipping optional 0009 spatial helper. Application uses Haversine fallback.';
  END IF;
END;
$$;

-- -----------------------------------------------------------------------------
-- 6. IN-TRANSACTION POST-CONDITION ASSERTIONS (Rolls back ALL changes on failure)
-- -----------------------------------------------------------------------------
DO $$
DECLARE
  v_oid OID;
BEGIN
  -- Assert all 5 V8 tables exist with RLS enabled
  IF EXISTS (
    SELECT t.name
    FROM (VALUES
      ('ntrip_organizations'),
      ('ntrip_branches'),
      ('ntrip_business_templates'),
      ('ntrip_integration_outbox'),
      ('ntrip_integration_inbox')
    ) AS t(name)
    LEFT JOIN pg_class c
      ON c.relname = t.name
     AND c.relnamespace = 'public'::regnamespace
     AND c.relkind = 'r'
    WHERE c.oid IS NULL OR c.relrowsecurity IS DISTINCT FROM TRUE
  ) THEN
    RAISE EXCEPTION 'POSTCONDITION_FAILED: One or more V8 foundation tables missing or RLS disabled.';
  END IF;

  -- Assert new additive columns exist
  IF (
    SELECT count(*) FROM information_schema.columns
    WHERE table_schema = 'public'
      AND (
        (table_name = 'ntrip_organizations' AND column_name IN ('industry_code', 'template_id', 'data_provenance', 'timezone'))
        OR (table_name = 'ntrip_branches' AND column_name IN ('code', 'operating_hours', 'data_provenance'))
      )
  ) <> 7 THEN
    RAISE EXCEPTION 'POSTCONDITION_FAILED: Missing expected V8 additive columns on ntrip_organizations/ntrip_branches.';
  END IF;

  -- Assert replay RPC security posture
  v_oid := to_regprocedure('public.ntrip_record_integration_webhook_atomic(text,text,text,text,boolean)');
  IF v_oid IS NULL THEN
    RAISE EXCEPTION 'POSTCONDITION_FAILED: ntrip_record_integration_webhook_atomic not created.';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
     AND has_function_privilege('anon', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'POSTCONDITION_FAILED: anon must NOT execute ntrip_record_integration_webhook_atomic.';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
     AND has_function_privilege('authenticated', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'POSTCONDITION_FAILED: authenticated must NOT execute ntrip_record_integration_webhook_atomic.';
  END IF;

  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role')
     AND NOT has_function_privilege('service_role', v_oid, 'EXECUTE') THEN
    RAISE EXCEPTION 'POSTCONDITION_FAILED: service_role MUST be able to execute ntrip_record_integration_webhook_atomic.';
  END IF;

  -- Assert replay index exists
  IF to_regclass('public.idx_ntrip_inbox_received_at') IS NULL THEN
    RAISE EXCEPTION 'POSTCONDITION_FAILED: idx_ntrip_inbox_received_at missing.';
  END IF;

  RAISE NOTICE 'ONE_TIME_DATABASE_UPGRADE assertions passed. Committing transaction.';
END;
$$;

COMMIT;
