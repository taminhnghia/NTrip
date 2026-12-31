-- =============================================================================
-- NTrip V8 Unified — Auto User Profile Sync Acceptance Verification (READ-ONLY)
-- Run AFTER 01_AUTO_PROFILE_SYNC.sql in Supabase SQL Editor.
-- =============================================================================

-- 1. Confirm trigger is attached to auth.users
SELECT
  tg.tgname AS trigger_name,
  pg_get_triggerdef(tg.oid) AS trigger_definition
FROM pg_trigger tg
JOIN pg_class c ON c.oid = tg.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'auth'
  AND c.relname = 'users'
  AND tg.tgname = 'on_auth_user_created_sync_ntrip_user';

-- 2. Confirm zero auth.users are missing a public.ntrip_users profile
SELECT
  count(*) AS missing_profiles_count
FROM auth.users au
WHERE au.email IS NOT NULL
  AND trim(au.email) <> ''
  AND NOT EXISTS (SELECT 1 FROM public.ntrip_users nu WHERE nu.id = au.id);

-- 3. Inspect current role counts (without exposing PII)
SELECT role, count(*) AS user_count
FROM public.ntrip_users
GROUP BY role
ORDER BY role;
