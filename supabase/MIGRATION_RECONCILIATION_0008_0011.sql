-- NTRIP V8.0 UNIFIED — READ-ONLY MIGRATION RECONCILIATION (0008 - 0011)
-- Safe for Supabase SQL Editor inspection on project owocufgyidzxssqkwyad.
-- Contains ZERO DDL/DML mutations (SELECT only). Run BEFORE approving migrations.

-- 1. Check V8.0 foundation tables (migration 0010)
SELECT table_name,
       (SELECT relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relname = t.table_name) AS rls_enabled
FROM information_schema.tables t
WHERE table_schema = 'public'
  AND table_name IN (
    'ntrip_industries',
    'ntrip_business_templates',
    'ntrip_booking_state_audit',
    'ntrip_integration_inbox',
    'ntrip_integration_outbox'
  )
ORDER BY table_name;

-- 2. Check durable replay RPC & privileges (migration 0011)
SELECT p.proname AS function_name,
       pg_get_function_identity_arguments(p.oid) AS args,
       p.prosecdef AS security_definer,
       has_function_privilege('anon', p.oid, 'EXECUTE') AS anon_can_execute,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS auth_can_execute,
       has_function_privilege('service_role', p.oid, 'EXECUTE') AS service_role_can_execute
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN (
    'ntrip_record_integration_webhook_atomic',
    'create_order_atomic',
    'verify_payos_webhook_atomic'
  )
ORDER BY p.proname;

-- 3. Check replay index (migration 0011)
SELECT indexname, tablename, indexdef
FROM pg_indexes
WHERE schemaname = 'public'
  AND indexname = 'idx_ntrip_inbox_received_at';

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

