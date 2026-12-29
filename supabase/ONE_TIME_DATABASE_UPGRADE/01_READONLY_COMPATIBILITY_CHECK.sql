-- =============================================================================
-- NTRIP V8.0 UNIFIED — ONE_TIME_DATABASE_UPGRADE (Step 1 of 3)
-- READ-ONLY COMPATIBILITY & BASELINE INSPECTION SQL
-- Target: https://owocufgyidzxssqkwyad.supabase.co
--
-- Safety guarantee:
--   - 100% READ-ONLY (SELECT statements only; ZERO DDL / ZERO DML).
--   - Safe to run when supabase_migrations.schema_migrations does NOT exist.
--   - Never assumes legacy migrations 0001-0007 were skipped.
-- =============================================================================

-- 1. Environment & Migration History Table Check (handles 42P01 safely)
SELECT
  current_database() AS database_name,
  current_user AS current_db_user,
  version() AS postgres_version,
  (to_regclass('supabase_migrations.schema_migrations') IS NOT NULL) AS has_supabase_migrations_history,
  (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r') AS public_table_count,
  (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity = FALSE) AS public_tables_without_rls;

-- 2. V8.0 Unified 5 Foundation Tables — Existence & RLS Status
WITH expected_tables(table_name, origin) AS (
  VALUES
    ('ntrip_organizations', '0001_legacy + 0010_additive_columns'),
    ('ntrip_branches', '0001_legacy + 0010_additive_columns'),
    ('ntrip_business_templates', '0010_new'),
    ('ntrip_integration_outbox', '0010_new'),
    ('ntrip_integration_inbox', '0010_new')
)
SELECT
  e.table_name,
  e.origin,
  (c.oid IS NOT NULL) AS table_exists,
  COALESCE(c.relrowsecurity, FALSE) AS rls_enabled,
  (SELECT count(*) FROM pg_policies p
    WHERE p.schemaname = 'public' AND p.tablename = e.table_name) AS policy_count,
  CASE WHEN c.oid IS NOT NULL THEN has_table_privilege('anon', c.oid, 'SELECT') ELSE FALSE END AS anon_select,
  CASE WHEN c.oid IS NOT NULL THEN has_table_privilege('authenticated', c.oid, 'SELECT') ELSE FALSE END AS auth_select
FROM expected_tables e
LEFT JOIN pg_namespace n ON n.nspname = 'public'
LEFT JOIN pg_class c ON c.relnamespace = n.oid AND c.relname = e.table_name AND c.relkind = 'r'
ORDER BY e.origin, e.table_name;

-- 3. Schema Check on Existing Legacy Tables (collision detection before 0010)
SELECT
  table_name,
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN (
    'ntrip_organizations',
    'ntrip_branches',
    'ntrip_users',
    'ntrip_rewards_ledger',
    'ntrip_payment_webhook_events'
  )
ORDER BY table_name, ordinal_position;

-- 4. Required V8 Additive Columns Check (ntrip_organizations & ntrip_branches)
WITH expected_cols(table_name, column_name) AS (
  VALUES
    ('ntrip_organizations', 'industry_code'),
    ('ntrip_organizations', 'template_id'),
    ('ntrip_organizations', 'data_provenance'),
    ('ntrip_organizations', 'timezone'),
    ('ntrip_branches', 'code'),
    ('ntrip_branches', 'operating_hours'),
    ('ntrip_branches', 'data_provenance')
)
SELECT
  ec.table_name,
  ec.column_name,
  (c.column_name IS NOT NULL) AS column_exists,
  c.data_type,
  c.is_nullable
FROM expected_cols ec
LEFT JOIN information_schema.columns c
  ON c.table_schema = 'public'
 AND c.table_name = ec.table_name
 AND c.column_name = ec.column_name
ORDER BY ec.table_name, ec.column_name;

-- 5. Privileged Business Functions & RPC Execution Rights (0001-0008 + 0011)
WITH expected_funcs(proname) AS (
  VALUES
    ('ntrip_prevent_mutation'),
    ('ntrip_current_role'),
    ('ntrip_is_admin'),
    ('ntrip_is_org_member'),
    ('ntrip_expire_stale_holds'),
    ('ntrip_create_hold_atomic'),
    ('ntrip_record_payment_webhook_atomic'),
    ('ntrip_redeem_promotion_atomic'),
    ('ntrip_earn_reward_points_atomic'),
    ('ntrip_create_support_ticket_atomic'),
    ('ntrip_reply_support_ticket_atomic'),
    ('ntrip_update_support_ticket_atomic'),
    ('ntrip_cancel_booking_atomic'),
    ('ntrip_reconcile_unapplied_payments'),
    ('ntrip_claim_background_job_atomic'),
    ('ntrip_complete_background_job_atomic'),
    ('ntrip_check_pilot_limits_atomic'),
    ('ntrip_get_bi_metrics_summary'),
    ('ntrip_transition_refund_status_atomic'),
    ('ntrip_create_order_with_pilot_check_atomic'),
    ('ntrip_guard_user_role_change'),
    ('ntrip_guard_user_role_insert'),
    ('ntrip_record_integration_webhook_atomic')
)
SELECT
  ef.proname AS function_name,
  (p.oid IS NOT NULL) AS exists_in_public,
  CASE WHEN p.oid IS NOT NULL THEN pg_get_function_identity_arguments(p.oid) ELSE NULL END AS args,
  COALESCE(p.prosecdef, FALSE) AS security_definer,
  p.proconfig AS function_config,
  CASE WHEN p.oid IS NOT NULL AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
       THEN has_function_privilege('anon', p.oid, 'EXECUTE') ELSE NULL END AS anon_exec,
  CASE WHEN p.oid IS NOT NULL AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
       THEN has_function_privilege('authenticated', p.oid, 'EXECUTE') ELSE NULL END AS auth_exec,
  CASE WHEN p.oid IS NOT NULL AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role')
       THEN has_function_privilege('service_role', p.oid, 'EXECUTE') ELSE NULL END AS service_role_exec
FROM expected_funcs ef
LEFT JOIN pg_namespace n ON n.nspname = 'public'
LEFT JOIN pg_proc p ON p.pronamespace = n.oid AND p.proname = ef.proname
ORDER BY (p.oid IS NULL) DESC, ef.proname;

-- 6. Role Guard Triggers & Enum Check (0007 / 0008)
SELECT
  t.tgname AS trigger_name,
  c.relname AS table_name,
  t.tgenabled AS enabled_flag,
  pg_get_triggerdef(t.oid) AS trigger_def
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND NOT t.tgisinternal
  AND t.tgname IN ('trg_ntrip_users_role_guard', 'trg_ntrip_users_role_insert_guard')
ORDER BY t.tgname;

SELECT
  typname,
  array_agg(enumlabel ORDER BY enumsortorder) AS enum_values
FROM pg_type t
JOIN pg_enum e ON e.enumtypid = t.oid
JOIN pg_namespace n ON n.oid = t.typnamespace
WHERE n.nspname = 'public'
  AND t.typname = 'ntrip_role'
GROUP BY typname;

-- 7. Existing Policies on Security-Sensitive Tables
SELECT schemaname, tablename, policyname, cmd, roles, qual, with_check
FROM pg_policies
WHERE schemaname = 'public'
  AND tablename IN (
    'ntrip_users',
    'ntrip_organizations',
    'ntrip_branches',
    'ntrip_rewards_ledger',
    'ntrip_payment_webhook_events',
    'ntrip_business_templates',
    'ntrip_integration_outbox',
    'ntrip_integration_inbox'
  )
ORDER BY tablename, policyname;

-- 8. Replay & Legacy Indexes Check
SELECT tablename, indexname, indexdef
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

-- 9. Optional PostGIS Extension Availability (0009 is safely skipped if absent)
SELECT name, default_version, installed_version
FROM pg_available_extensions
WHERE name IN ('postgis', 'pgcrypto', 'btree_gist')
ORDER BY name;

-- 10. Existing Data Baseline Row Counts (compare with Step 3 post-upgrade)
SELECT 'ntrip_users' AS table_name, count(*) AS row_count FROM public.ntrip_users
UNION ALL SELECT 'ntrip_organizations', count(*) FROM public.ntrip_organizations
UNION ALL SELECT 'ntrip_branches', count(*) FROM public.ntrip_branches
UNION ALL SELECT 'ntrip_master_orders', count(*) FROM public.ntrip_master_orders
UNION ALL SELECT 'ntrip_payments', count(*) FROM public.ntrip_payments
UNION ALL SELECT 'ntrip_rewards_ledger', count(*) FROM public.ntrip_rewards_ledger
UNION ALL SELECT 'ntrip_payment_webhook_events', count(*) FROM public.ntrip_payment_webhook_events
ORDER BY table_name;

-- 11. Check ALL public tables without RLS (must be 0 rows)
SELECT c.relname AS table_without_rls
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND c.relkind = 'r'
  AND c.relrowsecurity = FALSE
ORDER BY c.relname;
