# NTrip V6.1.0 — Master Release Report (SMP18–SMP22)

**Release Candidate:** `NTrip V6.1.0` (Commercial Launch Candidate)  
**Service Worker Cache:** `ntrip-static-v610`  
**Operating Mode:** `PUBLIC_DEMO` (`COMMERCIAL_DISABLED`)  
**Baseline Cited:** `V6.0.1` (`6bdce3d9e949d1ff7d28cb55e58df1b0ea24b38f`, failed GitHub Actions run `51707415022` — J30 stale version assertion)  
**Container Environment Note:** No `.git` remote, Vercel CLI token, `psql`/Docker binary, or Playwright Chromium binary is present in this container.

## 1. Workstreams Completed

- **Wave 1 / Workstream A (SMP18 — CI Hotfix & Centralized Versioning):**
  - Fixed J30 (`e2e/ntrip-v53.transactions.spec.ts`) and legacy E2E (`e2e/ntrip-v52.transactions.spec.ts`) to read `readReleaseMetadata().footerLabel` dynamically from `package.json`.
  - Created canonical `server/lib/releaseInfo.ts`, `src/config/releaseMeta.ts`, and `scripts/check-version.ts` (`npm run check:version`).
  - Removed hardcoded version drift from `src/config/appConfig.ts`, `api/v5/health.ts`, `api/v6/control-center.ts`, `src/pages/SuperPlatformV5Page.tsx` (replaced stale `v5.0.0`), and 7 integration test suites (`ntripV53`, `ntripV531`, `ntripV532`, `ntripV55`, `ntripV56`, `ntripV60`, `ntripV601`).
  - Synchronized `package.json`, `package-lock.json`, and `public/sw.js` to `6.1.0` / `ntrip-static-v610`.
  - Added `check:secrets` and `check:version` to `.github/workflows/ci-e2e.yml`.
- **Wave 2 / Workstreams B & C (SMP19–SMP20 — Database, Refunds, Pilot Atomicity, Jobs, Email Outbox & Env Wizard):**
  - Authored `supabase/migrations/0007_ntrip_v610_launch_hardening.sql`:
    - Widened `ntrip_refunds.status` (`FAILED`, `NOT_APPLICABLE`) and `ntrip_ledger_entries.entry_type` (`REFUND_REQUESTED`, `REFUND_REVERSED`).
    - Updated `ntrip_cancel_booking_atomic` so monetary refunds start at `REQUESTED` + `REFUND_REQUESTED` liability (never premature `REFUND_ISSUED` / `COMPLETED`).
    - Added `ntrip_transition_refund_status_atomic` requiring settlement evidence (`provider_refund_ref`) before marking `COMPLETED` and writing `REFUND_ISSUED`.
    - Added `ntrip_create_order_with_pilot_check_atomic` combining `pg_advisory_xact_lock(601001)`, quote/hold locking, pilot cap checks, and `ntrip_master_orders` insert in one single transaction.
    - Added `trg_ntrip_users_role_guard` trigger preventing unauthorized role elevation.
    - Added `idempotency_key` and `provider_event_status` (`ACCEPTED_BY_PROVIDER` vs `DELIVERED` / `BOUNCED` / `FAILED` / `NOT_SENT`) to `ntrip_email_deliveries`.
    - Revoked `PUBLIC`/`anon`/`authenticated` `EXECUTE` on sensitive `SECURITY DEFINER` RPCs and granted exclusively to `service_role`.
  - Added `server/lib/refundStateMachine.ts` and `POST /api/v5/admin/refunds/transition`.
  - Upgraded `api/v5/orders/checkout.ts` to execute the single atomic RPC (`createOrderWithPilotCheckAtomic`).
  - Upgraded `api/v6/jobs/run.ts` to support both `GET` (Vercel Cron compatible) and `POST` under timing-safe `CRON_SECRET` Bearer auth or `admin`/`super_admin` JWT.
  - Upgraded `server/lib/email.ts`, `api/v5/notifications/send.ts`, and `api/v5/bookings/[id]/cancel.ts` with `Idempotency-Key` header forwarding and `provider_event_status`.
  - Upgraded `src/config/envWizard.ts` (27 entries with `requiredEnv`, provider dashboard links, zero secrets) and `src/config/readinessMatrix.ts`.
- **Wave 3–4 / Workstreams D & E (Executable QA & Documentation):**
  - Preserved all existing customer/mobile/GEO/NAVI/NTrip Connect/admin/i18n/SEO functionality.
  - Added `src/tests/ntripV610.test.ts` (12 executable runtime tests covering PayOS failure retry, tamper/mismatch, refund state machine, email idempotency, env isolation, overlap/pilot limits, and Migration `0007` contracts).
  - Updated `V56-03` and `V601-10` assertions to match the single atomic checkout RPC.

## 2. Final Go / No-Go Verdict

- **`PUBLIC_DEMO` V6.1.0 Release Candidate Push:** **`GO`** (pending external Git push + GitHub Actions Playwright execution).
- **Commercial Live Payments / Public Launch:** **`NO-GO`** until all external blockers in `docs/NTRIP_V610_REMAINING_BLOCKERS.md` are verified `PASS`.
