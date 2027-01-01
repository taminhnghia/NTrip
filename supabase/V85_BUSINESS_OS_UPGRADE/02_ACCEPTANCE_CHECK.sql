-- =============================================================================
-- NTRIP V8.5 UNIFIED — READ-ONLY Post-Upgrade Acceptance Check for Migration 0012
-- Confirms all 6 Business OS tables have RLS enabled, mandatory time-window CHECK
-- constraint exists, and all 3 RPCs are restricted strictly to service_role.
-- =============================================================================

SELECT c.relname AS table_name,
       c.relrowsecurity AS rls_enabled,
       has_table_privilege('anon', c.oid, 'INSERT') AS anon_can_insert,
       has_table_privilege('authenticated', c.oid, 'INSERT') AS auth_can_insert,
       has_table_privilege('service_role', c.oid, 'INSERT') AS service_role_can_insert
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relname IN (
    'ntrip_bos_resources',
    'ntrip_bos_bookings',
    'ntrip_bos_booking_items',
    'ntrip_bos_kitchen_tickets',
    'ntrip_bos_ledger_entries',
    'ntrip_bos_audit_events'
  )
ORDER BY c.relname;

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
    'ntrip_bos_create_booking_atomic',
    'ntrip_bos_transition_booking_atomic',
    'ntrip_bos_get_availability'
  )
ORDER BY p.proname;

SELECT conname AS constraint_name,
       pg_get_constraintdef(oid) AS definition
FROM pg_constraint
WHERE conrelid = 'public.ntrip_bos_booking_items'::regclass
  AND contype = 'c'
ORDER BY conname;
