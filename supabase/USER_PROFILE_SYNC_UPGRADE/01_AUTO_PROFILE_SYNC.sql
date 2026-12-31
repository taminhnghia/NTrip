-- =============================================================================
-- NTrip V8 Unified — Auto User Profile Sync & Safe Backfill Package
-- Target: Supabase PostgreSQL (auth.users -> public.ntrip_users)
--
-- SAFETY GUARANTEES:
--   1. Idempotent & transactional (BEGIN ... COMMIT) with automatic rollback on error.
--   2. Zero destructive statements (no DROP TABLE, no DELETE, no TRUNCATE).
--   3. New auth.users ALWAYS default to role = 'customer'::ntrip_role.
--      NEVER trusts raw_user_meta_data->>'role' and NEVER hardcodes any email.
--   4. ON CONFLICT (id) DO UPDATE strictly preserves existing public.ntrip_users.role
--      (never downgrades super_admin/admin and never escalates customer).
--   5. Backfill inserts only missing auth.users rows via ON CONFLICT (id) DO NOTHING.
--   6. Compatible with trg_ntrip_users_role_insert_guard (runs as postgres / definer).
--
-- ROLLBACK (run manually only if needed):
--   DROP TRIGGER IF EXISTS on_auth_user_created_sync_ntrip_user ON auth.users;
--   DROP FUNCTION IF EXISTS public.ntrip_handle_auth_user_sync();
--   -- (Existing rows in public.ntrip_users are intentionally preserved.)
-- =============================================================================

BEGIN;

-- 1. Pre-flight checks
DO $$
BEGIN
  IF to_regclass('auth.users') IS NULL THEN
    RAISE EXCEPTION 'PRECHECK_FAILED: auth.users does not exist.';
  END IF;
  IF to_regclass('public.ntrip_users') IS NULL THEN
    RAISE EXCEPTION 'PRECHECK_FAILED: public.ntrip_users does not exist.';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'ntrip_role') THEN
    RAISE EXCEPTION 'PRECHECK_FAILED: enum public.ntrip_role does not exist.';
  END IF;
END;
$$;

-- 2. Trigger function: sync auth.users -> public.ntrip_users safely
CREATE OR REPLACE FUNCTION public.ntrip_handle_auth_user_sync()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_email TEXT;
  v_full_name TEXT;
  v_phone TEXT;
  v_verified BOOLEAN;
BEGIN
  v_email := lower(trim(COALESCE(NEW.email, '')));
  IF v_email = '' THEN
    RETURN NEW;
  END IF;

  v_full_name := trim(COALESCE(
    NEW.raw_user_meta_data->>'full_name',
    NEW.raw_user_meta_data->>'name',
    split_part(v_email, '@', 1),
    ''
  ));
  v_phone := NULLIF(trim(COALESCE(
    NEW.raw_user_meta_data->>'phone',
    NEW.phone,
    ''
  )), '');
  v_verified := (NEW.email_confirmed_at IS NOT NULL);

  -- Always insert new accounts strictly as 'customer'.
  -- On conflict, update only email/email_verified/profile metadata when blank;
  -- NEVER mutate role or downgrade existing privileged accounts.
  INSERT INTO public.ntrip_users (
    id,
    email,
    full_name,
    phone,
    role,
    email_verified,
    created_at,
    updated_at
  )
  VALUES (
    NEW.id,
    v_email,
    v_full_name,
    v_phone,
    'customer'::public.ntrip_role,
    v_verified,
    COALESCE(NEW.created_at, now()),
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    email_verified = (public.ntrip_users.email_verified OR EXCLUDED.email_verified),
    full_name = CASE
      WHEN trim(COALESCE(public.ntrip_users.full_name, '')) = '' THEN EXCLUDED.full_name
      ELSE public.ntrip_users.full_name
    END,
    phone = COALESCE(public.ntrip_users.phone, EXCLUDED.phone),
    updated_at = now();

  RETURN NEW;
END;
$$;

-- Restrict direct execution of trigger function from public/anon/authenticated
REVOKE ALL ON FUNCTION public.ntrip_handle_auth_user_sync() FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON FUNCTION public.ntrip_handle_auth_user_sync() FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON FUNCTION public.ntrip_handle_auth_user_sync() FROM authenticated;
  END IF;
END;
$$;

-- 3. Idempotent trigger on auth.users (INSERT + email/verification updates)
DROP TRIGGER IF EXISTS on_auth_user_created_sync_ntrip_user ON auth.users;
CREATE TRIGGER on_auth_user_created_sync_ntrip_user
  AFTER INSERT OR UPDATE OF email, email_confirmed_at ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.ntrip_handle_auth_user_sync();

-- 4. Safe idempotent backfill for existing auth.users missing public.ntrip_users
INSERT INTO public.ntrip_users (
  id,
  email,
  full_name,
  phone,
  role,
  email_verified,
  created_at,
  updated_at
)
SELECT
  au.id,
  lower(trim(au.email)),
  trim(COALESCE(
    au.raw_user_meta_data->>'full_name',
    au.raw_user_meta_data->>'name',
    split_part(lower(trim(au.email)), '@', 1),
    ''
  )),
  NULLIF(trim(COALESCE(au.raw_user_meta_data->>'phone', au.phone, '')), ''),
  'customer'::public.ntrip_role,
  (au.email_confirmed_at IS NOT NULL),
  COALESCE(au.created_at, now()),
  now()
FROM auth.users au
WHERE au.email IS NOT NULL
  AND trim(au.email) <> ''
  AND NOT EXISTS (
    SELECT 1 FROM public.ntrip_users nu WHERE nu.id = au.id
  )
  AND NOT EXISTS (
    SELECT 1 FROM public.ntrip_users nu WHERE lower(nu.email) = lower(trim(au.email))
  )
ON CONFLICT (id) DO NOTHING;

COMMIT;
