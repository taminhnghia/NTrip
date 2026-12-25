# NTrip V6.0.1 — Blocker Register (SMP17)

**Release Candidate:** `NTrip V6.0.1` (`ntrip-static-v601`)  
**Baseline:** `V6.0.0` (user-cited commit `6f6b670200b2437c9cd65700b8fee05ff97873e9`; no `.git` present in this container)  
**Operating Mode:** `PUBLIC_DEMO` (`COMMERCIAL_DISABLED`)  
**Allowed Statuses:** `PASS` | `FAIL` | `BLOCKED` | `NOT CONFIGURED` | `NOT TESTED`

## 1. Code-Level P0/P1 Blockers Resolved in V6.0.1

| ID | Severity | Area | Root Cause Found in V6.0.0 | Fix Implemented in V6.0.1 | Status |
|---|---|---|---|---|---|
| B-01 | P0 | Support Center Persistence (`api/v6/support/tickets.ts`) | `GET` always returned `tickets: []`; `POST` returned `persistedToDatabase: config.flags.enableRealDatabase` without executing any DB write. | Implemented PostgreSQL-backed `GET` (paginated list + detail with messages & history), `POST` (`ntrip_create_support_ticket_atomic`), and `PATCH` (`ntrip_reply_support_ticket_atomic` / `ntrip_update_support_ticket_atomic`). `persistedToDatabase: true` is returned strictly after DB commit. | `PASS` |
| B-02 | P0 | PostgreSQL Enum Mismatch (`supabase/migrations/0005_*.sql`) | `ntrip_current_role() = 'support'` fails on a clean PostgreSQL database because `ntrip_role` in `0001` omitted `'support'`. | Added `::text` cast in `0005` (`tickets_own_read`, `ticket_msgs_read`) and `ALTER TYPE ntrip_role ADD VALUE IF NOT EXISTS 'support';` in `0006`. | `PASS` |
| B-03 | P0 | Cancellation & Refund Execution (`api/v5/bookings/[id]/cancel.ts`) | Production cancellation lacked an atomic PostgreSQL refund/inventory-release/ledger transaction. | Added `ntrip_cancel_booking_atomic` in `0006` (idempotent, verifies ownership, reads `total_collected_vnd`, policy, and `start_at` strictly from DB, releases blocks, updates orders, inserts refund + hash-chained ledger `REFUND_ISSUED`, notification, audit log). Endpoint logs email delivery to `ntrip_email_deliveries` and fails closed `503` if `isProduction && !enableRealDatabase`. | `PASS` |
| B-04 | P0 | PayOS Replay Cache Loss Window (`api/v5/payments/payos/webhook.ts`, `server/lib/payos.ts`) | `processPayOSWebhook` cached `idempotencyKey` before `db.recordPaymentWebhook(...)` succeeded, risking loss of valid retries after transient DB errors. | Added `deferCache: true` and `markWebhookProcessed(...)`; cache is populated strictly **after** PostgreSQL persistence succeeds. | `PASS` |
| B-05 | P0 | PayOS Order Ownership (`api/v5/payments/payos/create.ts`) | Missing order ownership check on non-admin PayOS link creation. | Added `db.getMasterOrderById(paymentRow.master_order_id)` ownership check requiring `orderRow.user_id === principal.userId` unless role is `admin`, `super_admin`, or `finance`. | `PASS` |
| B-06 | P0 | Fake Financial Reconciliation (`api/v5/admin/reconcile.ts`) | Previously instantiated an empty `new AppendOnlyFinancialLedger()` and returned a simulated reconciled result. | Replaced with real `db.reconcileUnappliedPayments()` + `db.getBiMetricsSummary()` RPC calls; fails closed with `503` when DB is unconfigured. | `PASS` |
| B-07 | P1 | Placeholder BI & Promo APIs (`api/v6/bi/metrics.ts`, `api/v6/promotions/validate.ts`) | BI returned static zeros/nulls; promotion validator never queried PostgreSQL `ntrip_promotions`. | Wired `ntrip_get_bi_metrics_summary()` (strictly `is_demo = false`) and `db.getActivePromotionByCode()` (mapping `percent_bps` to percent). | `PASS` |
| B-08 | P1 | Background Job Runner Missing | `ntrip_background_jobs` had no HTTP runner, lock expiry, retry backoff, or dead-letter queue. | Added `ntrip_job_runs`, `ntrip_job_dead_letter`, atomic claim/complete RPCs in `0006`, and `POST /api/v6/jobs/run` protected by timing-safe `CRON_SECRET` Bearer auth (or admin/super_admin JWT). | `PASS` |
| B-09 | P1 | Pilot Cap Enforcement Race Condition (`api/v5/orders/checkout.ts`) | No atomic DB check for pilot single-order, daily volume, and promo budget limits. | Added `ntrip_check_pilot_limits_atomic` with `pg_advisory_xact_lock(601001)` and invoked it during checkout when `pilotCfg.enabled` is true. | `PASS` |
| B-10 | P1 | Email Delivery Proof & Durability (`server/lib/email.ts`, `api/v5/notifications/send.ts`) | Email send needed 10s timeout, strict provider message ID check before reporting `SENT`, and durable DB logging. | Enforced `AbortSignal.timeout(10_000)`, required string `id` from provider JSON to report `SENT`, added `ntrip_email_deliveries` table and logging, and allowed `support` role on notifications endpoint. | `PASS` |
| B-11 | P1 | Strict TypeScript Union Mismatch (`server/lib/errors.ts`, `checkout.ts`, `supabaseDb.ts`) | Dynamic strings were passed directly to `ApiErrorCode` parameter (`tsc --noEmit` exit code 2). | Added `'PILOT_LIMIT_EXCEEDED'` to `ApiErrorCode`; mapped RPC error tags to canonical `'FORBIDDEN' | 'NOT_FOUND' | 'CONFLICT'` with raw `dbCode` in `details`. Verified `tsc --noEmit` exits `0`. | `PASS` |
| B-12 | P1 | Operator Env Setup Visibility (`src/config/envWizard.ts`, `AdminPortalPage.tsx`) | No single operator checklist matching `.env.example`. | Added 27-entry `ENV_WIZARD_ENTRIES` spec (zero secret values) rendered inside Admin Control Center tab. | `PASS` |

## 2. Remaining External Commercial Go-Live Blockers

| ID | Blocker | Status | Required Action |
|---|---|---|---|
| EXT-01 | Remote Git push & Vercel deployment of V6.0.1 (no `.git` / Vercel token in container; live site remains on `V5.3.2` / `ca3f4cc`) | `BLOCKED` | Push repository to GitHub and deploy to Vercel Preview/Production. |
| EXT-02 | Independent Supabase PostgreSQL provisioning & migration execution (`0001`, `0002`, `0004`, `0005`, `0006`; skip `0003` on prod) | `NOT CONFIGURED` | Provision dedicated NTrip Supabase project and configure server/client env vars. |
| EXT-03 | Supabase Auth live JWT & 8-role RBAC verification | `NOT CONFIGURED` | Test live token issuance, cross-user isolation, and role checks on Staging. |
| EXT-04 | Live PostgreSQL concurrency, RLS, cancellation & job queue tests | `NOT TESTED` | Execute integration & concurrency suite against live Staging PostgreSQL. |
| EXT-05 | PayOS sandbox & production credentials + webhook delivery test | `NOT CONFIGURED` | Register PayOS merchant channel, run signed/tampered/replay/mismatch webhook tests. |
| EXT-06 | Resend API key & domain SPF/DKIM verification | `NOT CONFIGURED` | Verify sender domain and test live `booking_cancellation` / voucher delivery. |
| EXT-07 | Sentry DSN & alert routing | `NOT CONFIGURED` | Configure `SENTRY_DSN` and confirm PII-scrubbed event ingestion. |
| EXT-08 | Playwright Chromium E2E suite execution (missing browser binary in container) | `BLOCKED` | Run `smoke`, `desktop`, and `mobile` suites in GitHub Actions CI. |
| EXT-09 | Database backup & point-in-time restore drill | `NOT TESTED` | Run restore drill on Staging Supabase project and verify ledger continuity. |
| EXT-10 | Legal & business sign-off on `/policies` (currently 11 `DRAFT` sections) | `BLOCKED` | Complete legal counsel and business-owner sign-off before live payments. |

## 3. Release Decision

- **`PUBLIC_DEMO` (V6.0.1 RC push):** `PASS` (ready to push once outside container)
- **Commercial Live Payments / Public Launch:** `BLOCKED` (**`NO-GO`** until `EXT-01` through `EXT-10` are cleared)
