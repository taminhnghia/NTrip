# NTrip V6.1.0 — Database Migration & Security Verification

**Live PostgreSQL / Supabase Status:** `NOT CONFIGURED`  
**Clean-DB SQL Execution & Live Concurrency / RLS Tests:** `NOT TESTED` (no `psql`, `postgres`, or `docker` binary in this container)  
**Static Migration Audit & Contract Tests:** `PASS` (`V54-04`, `V56-05`, `V60-01`, `V601-06`, `V610-06`)

## 1. Complete Migration Sequence (Independent NTrip Database Only)

| Order | Migration File | Purpose | Production |
|---|---|---|---|
| 1 | `0001_ntrip_core_schema.sql` | Core tables, enums, exclusion overlap constraint, append-only triggers. | **REQUIRED** |
| 2 | `0002_ntrip_rls_and_transactions.sql` | RLS policies, helper functions, `ntrip_expire_stale_holds`, `ntrip_create_hold_atomic`. | **REQUIRED** |
| — | `0003_ntrip_seed_dev_only.sql` | Dev-only seed guard — **raises exception and aborts on `production`**. | **DO NOT RUN** |
| 3 | `0004_ntrip_v56_storage_and_workflows.sql` | Storage buckets, workflows, RLS, `ntrip_record_payment_webhook_atomic`. | **REQUIRED** |
| 4 | `0005_ntrip_v60_commercial_operations.sql` | V6 commercial tables, RLS (`ntrip_current_role()::text = 'support'` fix). | **REQUIRED** |
| 5 | `0006_ntrip_v601_backend_integrity.sql` | Extends `ntrip_role` with `'support'`, adds ticket history, job queue/DLQ, email log table, reconcile & BI RPCs. | **REQUIRED** |
| 6 | `0007_ntrip_v610_launch_hardening.sql` | Refund state machine (`FAILED`/`NOT_APPLICABLE`, `REFUND_REQUESTED`/`REFUND_REVERSED`), single atomic checkout+pilot lock RPC, role guard trigger, email outbox idempotency/provider status, least-privilege RPC revokes/grants (`service_role` only). | **REQUIRED** |

## 2. Verified Key Safeguards in Migration `0007`

- **Single-Transaction Pilot Limit + Checkout:** `ntrip_create_order_with_pilot_check_atomic` acquires `pg_advisory_xact_lock(601001)`, locks quote & hold (`FOR UPDATE`), checks daily/single/promo caps, converts quote/hold/blocks, and inserts `ntrip_master_orders` in one transaction.
- **No Premature Cash Refund Entries:** `ntrip_cancel_booking_atomic` writes `REFUND_REQUESTED` liability (`REQUESTED`) or zero-amount `NOT_APPLICABLE`. Only `ntrip_transition_refund_status_atomic` writes settled `REFUND_ISSUED` — and strictly requires `provider_refund_ref` evidence (`length >= 4`).
- **Role Self-Escalation Guard:** `trg_ntrip_users_role_guard` rejects role mutations outside `service_role` / `postgres`.
- **RPC Least Privilege:** All sensitive `SECURITY DEFINER` RPCs execute `REVOKE ALL ... FROM PUBLIC, anon, authenticated` and `GRANT EXECUTE ... TO service_role`.
