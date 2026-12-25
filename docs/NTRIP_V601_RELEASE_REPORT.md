# NTrip V6.0.1 — Release Report (SMP17)

**Release Candidate:** `NTrip V6.0.1` (Production Pilot Candidate)  
**Service Worker Cache:** `ntrip-static-v601`  
**Operating Mode:** `PUBLIC_DEMO` (`COMMERCIAL_DISABLED`)  
**Live Deployment Baseline:** `https://ntrip-virid.vercel.app/` (still serving baseline `V5.3.2` / `ca3f4cc` until pushed & deployed externally)

## 1. Local Automated Verification Executed

| Check | Command / Tool | Result | Status |
|---|---|---|---|
| Production Bundle Build | `vite build` (`compile_applet`) | Build succeeded | `PASS` |
| Strict TypeScript Check | `tsc --noEmit` (`lint_applet`) | Exit code `0` (after fixing 2 `ApiErrorCode` typing errors) | `PASS` |
| Secret Scanner | `npm run check:secrets` | `0` hardcoded credentials across `src/`, `api/`, `server/`, `supabase/` | `PASS` |
| 4-Locale i18n Parity | `npm run check:i18n` | `1521` keys verified across `vi`, `en`, `zh`, `ja` (`1224` static `t()` keys) | `PASS` |
| Unit & Integration Suites | `npm run test:run` | `24` suites (`5` unit + `19` integration), `457` individual passing assertions, `0` failures | `PASS` |
| Playwright Chromium E2E | `smoke` / `desktop` / `mobile` | Container lacks Chromium binary; must run in GitHub Actions CI | `BLOCKED` |

## 2. Feature-by-Feature Evidence Matrix

| Feature Area | Source Implemented | DB Persistence | Auth / RBAC | Automated Tests | External Integration | Deployment | Open Blockers |
|---|---|---|---|---|---|---|---|
| Support Center Tickets (`/api/v6/support/tickets`) | `PASS` | `PASS` (SQL `0005`+`0006` ready; live DB `NOT CONFIGURED`) | `PASS` | `PASS` (`V601-01`) | `NOT CONFIGURED` | `BLOCKED` | `EXT-01..04` |
| Cancellation & Refund Engine (`/api/v5/bookings/[id]/cancel`) | `PASS` | `PASS` (`ntrip_cancel_booking_atomic` ready; live DB `NOT CONFIGURED`) | `PASS` | `PASS` (`V601-02`, `V60H-05`) | `NOT CONFIGURED` | `BLOCKED` | `EXT-01..06` |
| PayOS Create & Webhook (`/api/v5/payments/payos/*`) | `PASS` | `PASS` (`0004` RPC + deferred replay cache) | `PASS` (`V601-05`) | `PASS` (`V55-01..03`, `V56-01`, `V60H-01..04`, `V601-03..05`) | `NOT CONFIGURED` | `BLOCKED` | `EXT-05` |
| Financial Reconciliation (`/api/v5/admin/reconcile`) | `PASS` | `PASS` (`ntrip_reconcile_unapplied_payments` + BI RPC) | `PASS` | `PASS` (`V601-09`) | `NOT CONFIGURED` | `BLOCKED` | `EXT-02`, `EXT-04` |
| Checkout & Pilot Limits (`/api/v5/orders/checkout`) | `PASS` | `PASS` (`ntrip_check_pilot_limits_atomic` advisory lock) | `PASS` | `PASS` (`V601-10`, `V60H-06..08`) | `NOT CONFIGURED` | `BLOCKED` | `EXT-02`, `EXT-04` |
| Background Job Runner (`/api/v6/jobs/run`) | `PASS` | `PASS` (lock, backoff, `ntrip_job_dead_letter`) | `PASS` (`CRON_SECRET` / admin JWT) | `PASS` (`V601-07`, `V601-08`) | `NOT CONFIGURED` | `BLOCKED` | Scheduler + `EXT-02` |
| Executive BI & Promotions DB Lookup | `PASS` | `PASS` (`ntrip_get_bi_metrics_summary`, `ntrip_promotions`) | `PASS` | `PASS` (`V601-09`) | `NOT CONFIGURED` | `BLOCKED` | `EXT-02`, `EXT-04` |
| Transactional Email & Logs (`/api/v5/notifications/send`) | `PASS` | `PASS` (`ntrip_email_deliveries` + messageId check) | `PASS` | `PASS` (`V601-11`, `V601-12`) | `NOT CONFIGURED` | `BLOCKED` | `EXT-06` |
| Environment Configuration Wizard (Admin Control Center) | `PASS` | N/A (read-only spec, 27 entries, zero secrets) | `PASS` | `PASS` (`V601-13`) | N/A | `BLOCKED` | `EXT-01` |
| Commercial Policies (`/policies`, `/privacy`, `/terms`) | `PASS` (11 `DRAFT` sections) | N/A (static draft UI) | Public | `PASS` (`V60H-09`, `V60H-10`) | N/A | `BLOCKED` | `EXT-10` (legal sign-off) |

## 3. Go / No-Go Verdict

- **`PUBLIC_DEMO` V6.0.1 Release Candidate Push:** **`GO`** (pending external Git push & CI Playwright verification; zero hardcoded secrets, zero known build/lint/unit/integration failures, all commercial flags disabled).
- **Commercial Live Payments / Public Launch:** **`NO-GO`** until external Supabase (`0001`–`0006` live), PayOS sandbox/live verification, Resend domain verification, Sentry monitoring, Playwright CI pass, backup/restore drill, and legal sign-off on `/policies` are all `PASS`.
