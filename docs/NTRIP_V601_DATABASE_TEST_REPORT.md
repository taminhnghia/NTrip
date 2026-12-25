# NTrip V6.0.1 — Database Migration & Test Report (SMP17)

**Database Engine Target:** Independent Supabase PostgreSQL project (never shared with NTrip Pro)  
**Live PostgreSQL Connection Status:** `NOT CONFIGURED`  
**Live SQL Execution / RLS / Concurrency Tests:** `NOT TESTED`  
**Static Migration Audit & Automated Contract Tests:** `PASS` (`V54-04`, `V56-05`, `V60-01`, `V601-06`)

## 1. Migration Inventory & Execution Order

| Order | File | Purpose | Production Execution | Static Status | Live PG Status |
|---|---|---|---|---|---|
| 1 | `supabase/migrations/0001_ntrip_core_schema.sql` | Core tables, enums (`ntrip_role`), exclusion overlap constraint. | **REQUIRED** | `PASS` | `NOT TESTED` |
| 2 | `supabase/migrations/0002_ntrip_rls_and_transactions.sql` | RLS policies, helper functions (`ntrip_current_role`, `ntrip_is_admin`), core transactions. | **REQUIRED** | `PASS` | `NOT TESTED` |
| — | `supabase/migrations/0003_ntrip_seed_dev_only.sql` | Development seed data only. | **DO NOT RUN ON PRODUCTION** | `PASS` | `NOT TESTED` |
| 3 | `supabase/migrations/0004_ntrip_v56_storage_and_workflows.sql` | Storage buckets, workflows, RLS, `ntrip_record_payment_webhook_atomic`. | **REQUIRED** | `PASS` | `NOT TESTED` |
| 4 | `supabase/migrations/0005_ntrip_v60_commercial_operations.sql` | V6 commercial ops tables, support tickets, promotions, background jobs, RLS. Fixed `ntrip_current_role()::text = 'support'` enum cast bug. | **REQUIRED** | `PASS` | `NOT TESTED` |
| 5 | `supabase/migrations/0006_ntrip_v601_backend_integrity.sql` | Extends `ntrip_role` with `'support'`; adds `ntrip_support_ticket_history`, `ntrip_job_runs`, `ntrip_job_dead_letter`, `ntrip_email_deliveries`, refund idempotency columns, and 8 atomic/BI RPCs. | **REQUIRED** | `PASS` | `NOT TESTED` |

## 2. Critical PostgreSQL Bug Discovered & Fixed in V6.0.1

- **Defect:** In `0005_ntrip_v60_commercial_operations.sql`, RLS policies `tickets_own_read` and `ticket_msgs_read` compared `ntrip_current_role() = 'support'`. Because `ntrip_role` enum in `0001` lacked `'support'`, PostgreSQL would reject `0005` on a clean database.
- **Fix:** Cast `ntrip_current_role()::text = 'support'` in `0005` AND added `ALTER TYPE ntrip_role ADD VALUE IF NOT EXISTS 'support';` at the top of `0006`.
- **Important PostgreSQL Transaction Note:** `ALTER TYPE ... ADD VALUE` cannot always be referenced as an enum literal in the same transaction block in older PostgreSQL flows; using `::text` casts across `0005` and `0006` guarantees compatibility even when migrations run inside transactional wrappers.

## 3. Staging Verification Checklist (Pending Live DB)

All items below are currently `NOT TESTED` pending Supabase provisioning:
1. Run `0001` -> `0002` -> `0004` -> `0005` -> `0006` against a fresh empty Staging database (`0` errors).
2. Verify `ntrip_prevent_mutation()` blocks `UPDATE`/`DELETE` on `ntrip_support_ticket_history` and `ntrip_ledger_entries`.
3. Verify `anon` / cross-user JWTs cannot read another user's tickets, ticket history, email delivery logs, job runs, or dead-letter rows.
4. Verify `ntrip_cancel_booking_atomic` replay with identical `idempotency_key` returns `duplicate: true` with zero duplicate refunds or ledger rows.
5. Verify `ntrip_check_pilot_limits_atomic` serializes concurrent checkouts near `PILOT_MAX_DAILY_VOLUME_VND`.
6. Execute backup & point-in-time restore drill (`EXT-09`).
