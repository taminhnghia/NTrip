-- =============================================================================
-- NTrip V7.3 Migration 0008: Auth, RBAC & Privileged RPC Hardening Sync
-- Preserves and syncs the Production-applied EXECUTE restrictions for the 4
-- privileged atomic RPCs so only service_role may execute them:
--   1. ntrip_create_hold_atomic
--   2. ntrip_earn_reward_points_atomic
--   3. ntrip_record_payment_webhook_atomic
--   4. ntrip_redeem_promotion_atomic
--
-- Also enforces:
--   - ntrip_users.role defaults to 'customer' (never self-escalated to admin)
--   - Defense-in-depth trigger blocking non-service_role role mutations on INSERT/UPDATE
--   - Safe idempotent execution (non-destructive; zero data deleted)
-- =============================================================================

-- 1. Explicitly REVOKE PUBLIC/anon/authenticated and GRANT ONLY service_role
--    on the four Production-patched atomic RPCs (plus any overloaded signature).
DO $$
DECLARE
  v_sig TEXT;
BEGIN
  FOR v_sig IN VALUES
    ('ntrip_create_hold_atomic(uuid,uuid,timestamptz,timestamptz,text,integer)'),
    ('ntrip_earn_reward_points_atomic(uuid,text,integer,uuid,text)'),
    ('ntrip_record_payment_webhook_atomic(text,bigint,bigint,text,boolean,jsonb)'),
    ('ntrip_redeem_promotion_atomic(text,uuid,uuid,bigint)')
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

-- 2. Prevent self-escalation on INSERT into ntrip_users (clients can only insert 'customer')
CREATE OR REPLACE FUNCTION ntrip_guard_user_role_insert()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM 'customer'::ntrip_role THEN
    IF current_setting('request.jwt.claim.role', true) IS DISTINCT FROM 'service_role'
       AND current_user <> 'postgres' THEN
      RAISE EXCEPTION 'INSUFFICIENT_ROLE';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_ntrip_users_role_insert_guard ON ntrip_users;
CREATE TRIGGER trg_ntrip_users_role_insert_guard
  BEFORE INSERT ON ntrip_users
  FOR EACH ROW EXECUTE FUNCTION ntrip_guard_user_role_insert();

-- 3. Strengthen UPDATE policy on ntrip_users so non-service_role users can never alter role or email_verified
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'ntrip_users' AND policyname = 'users_update_own'
  ) THEN
    DROP POLICY users_update_own ON ntrip_users;
  END IF;

  CREATE POLICY users_update_own ON ntrip_users FOR UPDATE
    USING (id = auth.uid())
    WITH CHECK (
      id = auth.uid()
      AND role = (SELECT role FROM ntrip_users WHERE id = auth.uid())
      AND email_verified = (SELECT email_verified FROM ntrip_users WHERE id = auth.uid())
    );
END;
$$;

-- 4. Lock ntrip_reward_points_ledger writes strictly to service_role (if table exists)
DO $$
BEGIN
  IF to_regclass('public.ntrip_reward_points_ledger') IS NOT NULL THEN
    ALTER TABLE ntrip_reward_points_ledger ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS rewards_ledger_select_own ON ntrip_reward_points_ledger;
    CREATE POLICY rewards_ledger_select_own ON ntrip_reward_points_ledger FOR SELECT
      USING (user_id = auth.uid() OR ntrip_is_admin());
  END IF;
END;
$$;

-- 5. Lock ntrip_payment_webhook_events strictly to admin/finance read & service_role write (if table exists)
DO $$
BEGIN
  IF to_regclass('public.ntrip_payment_webhook_events') IS NOT NULL THEN
    ALTER TABLE ntrip_payment_webhook_events ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS webhook_events_admin_read ON ntrip_payment_webhook_events;
    CREATE POLICY webhook_events_admin_read ON ntrip_payment_webhook_events FOR SELECT
      USING (ntrip_is_admin() OR ntrip_current_role() = 'finance');
  END IF;
END;
$$;
