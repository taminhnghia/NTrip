# NTrip V6.0.1 — Transaction Integrity Specification & Verification (SMP17)

**Status Summary:**  
- **SQL & Application Guardrails:** `PASS` (verified via static inspection + `V601` / `V60H` / `V56` / `V54` test suites)  
- **Live PostgreSQL Concurrency / Lock Contention Testing:** `NOT TESTED` (requires live Staging Supabase PostgreSQL)

## 1. Atomic RPC Inventory (`0002`, `0004`, `0005`, `0006`)

| RPC Function | Migration | Atomicity & Concurrency Mechanism | Idempotency Key / Guard | Integrity Invariants |
|---|---|---|---|---|
| `ntrip_create_support_ticket_atomic` | `0006` | Single PL/pgSQL transaction (`SECURITY DEFINER`, `search_path = public`). | Unique generated `ticket_number` (`NTR-SUP-...`). | Verifies `booking_ref` exists and belongs to `p_user_id` (unless staff); inserts ticket, immutable history event (`CREATED`), and audit log atomically. |
| `ntrip_reply_support_ticket_atomic` | `0006` | Row lock `SELECT ... FOR UPDATE` on `ntrip_support_tickets`. | N/A (ordered message append). | Enforces owner or staff role (`support`/`admin`/`super_admin`), transitions status deterministically (`OPEN` -> `IN_REVIEW` -> `WAITING_CUSTOMER`), appends immutable history. |
| `ntrip_update_support_ticket_atomic` | `0006` | Row lock `SELECT ... FOR UPDATE` on `ntrip_support_tickets`. | Validated status enum check. | Restricts mutations to `support`/`admin`/`super_admin`; writes `RESOLVED`/`ASSIGNED`/`STATUS_CHANGED` history + audit log. |
| `ntrip_cancel_booking_atomic` | `0006` | Row lock `SELECT ... FOR UPDATE` on `ntrip_master_orders`. | `ntrip_refunds.idempotency_key UNIQUE` checked first; returns `duplicate: true` on replay. | Reads `total_collected_vnd`, `cancellation_policy`, and `MIN(bi.start_at)` strictly from PostgreSQL; blocks `CANCELLED`/`COMPLETED` re-cancellation; releases `ACTIVE`/`CONFIRMED` `ntrip_resource_blocks`; cancels sub/master order; inserts `ntrip_refunds`; appends SHA-256 hash-chained `ntrip_ledger_entries` (`REFUND_ISSUED`, `ON CONFLICT DO NOTHING`); queues in-app notification & audit log. |
| `ntrip_reconcile_unapplied_payments` | `0006` | `FOR UPDATE OF p, mo SKIP LOCKED` across joined webhook/payment/order rows. | Skips already-`PAID` rows cleanly; safe across concurrent workers. | Repairs only rows where `e.signature_valid = true` and payment/order state lagged behind; updates `total_collected_vnd = GREATEST(...)`. |
| `ntrip_claim_background_job_atomic` | `0006` | Row lock `SELECT ... FOR UPDATE` on `ntrip_background_jobs`. | Lock expiry check (`lock_expires_at > now()`) and backoff check (`next_run_at > now()`). | Prevents overlapping execution across multiple serverless instances; inserts `RUNNING` row in `ntrip_job_runs`. |
| `ntrip_complete_background_job_atomic` | `0006` | Row lock `SELECT ... FOR UPDATE` on `ntrip_background_jobs`. | Scoped to `p_run_id` and `p_job_name`. | Resets retries on success (`next_run_at = now() + 5 minutes`); on failure increments `retry_count`, applies exponential backoff `LEAST(3600, 30 * 2^retry_count)` seconds, promotes to `ntrip_job_dead_letter` once `retry_count >= max_retries` (default `3`). |
| `ntrip_check_pilot_limits_atomic` | `0006` | Transaction-scoped advisory lock `pg_advisory_xact_lock(601001)`. | Serialized inside checkout transaction scope. | Sums strictly `is_demo = false`, non-`CANCELLED` daily orders and `ntrip_promotion_redemptions`; enforces single-order, daily volume, and promo budget caps atomically. |
| `ntrip_record_payment_webhook_atomic` | `0004` | Unique constraint + atomic payment/order update. | `idempotency_key` deduplication across serverless instances. | Paired with V6.0.1 deferred fast-path cache (`markWebhookProcessed` only after RPC success). |

## 2. Immutability & Audit Protections

- `ntrip_support_ticket_history` carries `BEFORE UPDATE OR DELETE` trigger `trg_ntrip_ticket_history_immutable` calling `ntrip_prevent_mutation()`. (`PASS` — SQL authored; `NOT TESTED` on live PG)
- `ntrip_support_messages` RLS policy `ticket_msgs_insert_own` blocks customers from forging `is_staff_reply = true` or posting onto other users' tickets. (`PASS` — SQL authored; `NOT TESTED` on live PG)
- `ntrip_ledger_entries` uses SHA-256 hash chaining (`prev_hash` -> `entry_hash`) for `REFUND_ISSUED` entries (`ON CONFLICT (idempotency_key) DO NOTHING`). (`PASS` — SQL authored; `NOT TESTED` on live PG)
- `ntrip_email_deliveries` RLS restricts reads to `ntrip_is_admin() OR user_id = auth.uid()`. (`PASS` — SQL authored; `NOT TESTED` on live PG)

## 3. Verification Gap

Concurrent double-booking, simultaneous cancellation replay, webhook-vs-reconcile race conditions, and advisory lock throughput under parallel connections MUST be executed on a live Staging PostgreSQL database (`NOT TESTED` in this container).
