-- NTRIP V8.0 UNIFIED — READ-ONLY MIGRATION RECONCILIATION (0008 - 0011)
-- Aligned with actual schema in supabase/migrations/0001..0011.
-- For the full ONE_TIME_DATABASE_UPGRADE package, see:
--   supabase/ONE_TIME_DATABASE_UPGRADE/01_READONLY_COMPATIBILITY_CHECK.sql
--   supabase/ONE_TIME_DATABASE_UPGRADE/02_ONE_TIME_UPGRADE_TRANSACTIONAL.sql
--   supabase/ONE_TIME_DATABASE_UPGRADE/03_POST_UPGRADE_ACCEPTANCE.sql
--   supabase/ONE_TIME_DATABASE_UPGRADE/README_RUNBOOK.md
-- Contains ZERO DDL/DML mutations (SELECT only).

-- 1. Check V8.0 foundation tables (0001 legacy upgraded + 0010 new)
SELECT table_name,
       (SELECT relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relname = t.table_name) AS rls_enabled
FROM information_schema.tables t
WHERE table_schema = 'public'
  AND table_name IN (
    'ntrip_organizations',
    'ntrip_branches',
    'ntrip_business_templates',
    'ntrip_integration_outbox',
    'ntrip_integration_inbox'
  )
ORDER BY table_name;

-- 2. Check durable replay RPC & privileged atomic RPC rights (0008 + 0011)
SELECT p.proname AS function_name,
       pg_get_function_identity_arguments(p.oid) AS args,
       p.prosecdef AS security_definer,
       p.proconfig AS function_config,
       CASE WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
            THEN has_function_privilege('anon', p.oid, 'EXECUTE') ELSE NULL END AS anon_can_execute,
       CASE WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
            THEN has_function_privilege('authenticated', p.oid, 'EXECUTE') ELSE NULL END AS auth_can_execute,
       CASE WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role')
            THEN has_function_privilege('service_role', p.oid, 'EXECUTE') ELSE NULL END AS service_role_can_execute
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN (
    'ntrip_record_integration_webhook_atomic',
    'ntrip_create_hold_atomic',
    'ntrip_earn_reward_points_atomic',
    'ntrip_record_payment_webhook_atomic',
    'ntrip_redeem_promotion_atomic'
  )
ORDER BY p.proname;

-- 3. Check replay & V8 additive indexes (0010 + 0011)
SELECT indexname, tablename, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname IN (
    'idx_ntrip_orgs_provenance',
    'idx_ntrip_branches_org',
    'idx_ntrip_branches_org_code',
    'idx_ntrip_branches_provenance',
    'idx_ntrip_outbox_status',
    'idx_ntrip_inbox_received_at'
  )
ORDER BY tablename, indexname;

-- 4. Check optional PostGIS availability (migration 0009)
SELECT name, default_version, installed_version
FROM pg_available_extensions
WHERE name = 'postgis';

-- 5. Check RLS status on core public tables (read-only)
SELECT c.relname AS table_name,
       c.relrowsecurity AS rls_enabled,
       (SELECT count(*) FROM pg_policies p WHERE p.schemaname = 'public' AND p.tablename = c.relname) AS policy_count
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
ORDER BY c.relrowsecurity ASC, c.relname ASC
LIMIT 60;

-- 6. Check Storage buckets & public flags (read-only)
SELECT id, name, public, file_size_limit, allowed_mime_types
FROM storage.buckets
ORDER BY id;
