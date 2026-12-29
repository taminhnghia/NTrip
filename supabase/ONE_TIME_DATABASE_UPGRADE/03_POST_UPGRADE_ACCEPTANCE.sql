-- =============================================================================
-- NTRIP V8.0 UNIFIED — ONE_TIME_DATABASE_UPGRADE (Step 3 of 3)
-- POST-UPGRADE READ-ONLY ACCEPTANCE SQL
-- Target: https://owocufgyidzxssqkwyad.supabase.co
--
-- Safety guarantee: 100% READ-ONLY (SELECT only).
-- Expected result summary:
--   - public_table_count = 57 (54 legacy + 3 new)
--   - public_tables_without_rls = 0
--   - All 5 V8 foundation tables exist with rls_enabled = true
--   - All 3 new V8 tables have anon_select = false, auth_select = false
--   - All privileged RPCs (including ntrip_record_integration_webhook_atomic):
--     anon_exec = false, auth_exec = false, service_role_exec = true
-- =============================================================================

-- 1. Global Table Count & RLS Gate
SELECT
  (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r') AS public_table_count,
  (SELECT count(*) FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity = FALSE) AS public_tables_without_rls;

-- 2. V8.0 Unified 5 Foundation Tables & Zero Auto-Opened Access Check
WITH expected(table_name) AS (
  VALUES
    ('ntrip_organizations'),
    ('ntrip_branches'),
    ('ntrip_business_templates'),
    ('ntrip_integration_outbox'),
    ('ntrip_integration_inbox')
)
SELECT
  e.table_name,
  (c.oid IS NOT NULL) AS exists_ok,
  COALESCE(c.relrowsecurity, FALSE) AS rls_enabled,
  CASE WHEN c.oid IS NOT NULL AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
       THEN has_table_privilege('anon', c.oid, 'SELECT') ELSE FALSE END AS anon_select,
  CASE WHEN c.oid IS NOT NULL AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
       THEN has_table_privilege('authenticated', c.oid, 'SELECT') ELSE FALSE END AS auth_select,
  CASE WHEN c.oid IS NOT NULL AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role')
       THEN has_table_privilege('service_role', c.oid, 'SELECT') ELSE FALSE END AS service_role_select
FROM expected e
LEFT JOIN pg_namespace n ON n.nspname = 'public'
LEFT JOIN pg_class c ON c.relnamespace = n.oid AND c.relname = e.table_name AND c.relkind = 'r'
ORDER BY e.table_name;

-- 3. Verify 7 Additive V8 Columns on Legacy ntrip_organizations & ntrip_branches
SELECT table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND (
    (table_name = 'ntrip_organizations' AND column_name IN ('industry_code', 'template_id', 'data_provenance', 'timezone'))
    OR (table_name = 'ntrip_branches' AND column_name IN ('code', 'operating_hours', 'data_provenance'))
  )
ORDER BY table_name, column_name;

-- 4. Verify Indexes & Constraints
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

SELECT conname, conrelid::regclass AS table_name, pg_get_constraintdef(oid) AS constraint_def
FROM pg_constraint
WHERE conname IN ('chk_ntrip_orgs_data_provenance', 'chk_ntrip_branches_data_provenance')
ORDER BY conname;

-- 5. Verify Privileged RPC Least-Privilege Grants & search_path
SELECT
  p.proname AS function_name,
  p.prosecdef AS security_definer,
  p.proconfig AS function_config,
  CASE WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
       THEN has_function_privilege('anon', p.oid, 'EXECUTE') ELSE NULL END AS anon_exec,
  CASE WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated')
       THEN has_function_privilege('authenticated', p.oid, 'EXECUTE') ELSE NULL END AS auth_exec,
  CASE WHEN EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role')
       THEN has_function_privilege('service_role', p.oid, 'EXECUTE') ELSE NULL END AS service_role_exec
FROM pg_proc p
JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN (
    'ntrip_record_integration_webhook_atomic',
    'ntrip_create_hold_atomic',
    'ntrip_earn_reward_points_atomic',
    'ntrip_record_payment_webhook_atomic',
    'ntrip_redeem_promotion_atomic',
    'ntrip_create_support_ticket_atomic',
    'ntrip_reply_support_ticket_atomic',
    'ntrip_update_support_ticket_atomic',
    'ntrip_cancel_booking_atomic',
    'ntrip_transition_refund_status_atomic',
    'ntrip_create_order_with_pilot_check_atomic',
    'ntrip_reconcile_unapplied_payments',
    'ntrip_claim_background_job_atomic',
    'ntrip_complete_background_job_atomic',
    'ntrip_check_pilot_limits_atomic',
    'ntrip_get_bi_metrics_summary',
    'ntrip_expire_stale_holds'
  )
ORDER BY p.proname;

-- 6. Verify User Role Guard Triggers
SELECT t.tgname, c.relname AS table_name, t.tgenabled
FROM pg_trigger t
JOIN pg_class c ON c.oid = t.tgrelid
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname = 'public'
  AND NOT t.tgisinternal
  AND t.tgname IN ('trg_ntrip_users_role_guard', 'trg_ntrip_users_role_insert_guard')
ORDER BY t.tgname;

-- 7. Data Preservation Check (compare exact counts with Step 1 output)
SELECT 'ntrip_users' AS table_name, count(*) AS row_count FROM public.ntrip_users
UNION ALL SELECT 'ntrip_organizations', count(*) FROM public.ntrip_organizations
UNION ALL SELECT 'ntrip_branches', count(*) FROM public.ntrip_branches
UNION ALL SELECT 'ntrip_master_orders', count(*) FROM public.ntrip_master_orders
UNION ALL SELECT 'ntrip_payments', count(*) FROM public.ntrip_payments
UNION ALL SELECT 'ntrip_rewards_ledger', count(*) FROM public.ntrip_rewards_ledger
UNION ALL SELECT 'ntrip_payment_webhook_events', count(*) FROM public.ntrip_payment_webhook_events
UNION ALL SELECT 'ntrip_business_templates', count(*) FROM public.ntrip_business_templates
UNION ALL SELECT 'ntrip_integration_outbox', count(*) FROM public.ntrip_integration_outbox
UNION ALL SELECT 'ntrip_integration_inbox', count(*) FROM public.ntrip_integration_inbox
ORDER BY table_name;

-- 8. Optional Rollback-Wrapped Smoke Test (uncomment to run safely — leaves 0 test rows)
/*
BEGIN;
  SELECT public.ntrip_record_integration_webhook_atomic('evt-smoke-001', 'ntrip-pro-os', 'idem-smoke-001', 'nonce-smoke-001', TRUE) AS first_call;
  SELECT public.ntrip_record_integration_webhook_atomic('evt-smoke-001', 'ntrip-pro-os', 'idem-smoke-001', 'nonce-smoke-002', TRUE) AS dup_idem_call;
  SELECT public.ntrip_record_integration_webhook_atomic('evt-smoke-002', 'ntrip-pro-os', 'idem-smoke-002', 'nonce-smoke-001', TRUE) AS replay_nonce_call;
ROLLBACK;
*/
