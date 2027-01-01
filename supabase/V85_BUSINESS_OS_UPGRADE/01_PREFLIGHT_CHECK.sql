-- =============================================================================
-- NTRIP V8.5 UNIFIED — READ-ONLY Preflight Check for Migration 0012 (Final)
-- Zero DDL/DML mutations (SELECT only). Run BEFORE applying 0012.
-- =============================================================================

SELECT table_name,
       (SELECT relrowsecurity FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relname = t.table_name) AS rls_enabled
FROM information_schema.tables t
WHERE table_schema = 'public'
  AND table_name IN (
    'ntrip_organizations',
    'ntrip_branches',
    'ntrip_bos_resources',
    'ntrip_bos_bookings',
    'ntrip_bos_booking_items',
    'ntrip_bos_kitchen_tickets',
    'ntrip_bos_ledger_entries',
    'ntrip_bos_audit_events'
  )
ORDER BY table_name;

SELECT p.proname AS function_name,
       pg_get_function_identity_arguments(p.oid) AS args,
       p.prosecdef AS security_definer
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN (
    'ntrip_bos_create_booking_atomic',
    'ntrip_bos_transition_booking_atomic',
    'ntrip_bos_get_availability'
  )
ORDER BY p.proname;
