# NTrip V6.0.0 — Final Master System Audit (SMP16 Gate 01)

- **Version**: `6.0.0` (Release Candidate)
- **Operating Mode**: `PUBLIC_DEMO` (`COMMERCIAL_DISABLED`)
- **Commit in Workspace**: `local` (no `.git` directory present in container; baseline live Vercel remains `5.3.2` / `ca3f4cc`)
- **Independence**: Fully independent from NTrip Pro (no shared database, accounts, or inventory required)

## Consolidated Issue Register & Remediation Status

| ID | Severity | Location | Finding | Status |
|---|---|---|---|---|
| SMP16-01 | **P0** | `api/v5/payments/payos/create.ts` | Missing Bearer auth check, unvalidated redirect URL origins, and trusted client-supplied `amountVnd` without DB lookup. | **FIXED** — Enforces Supabase Bearer auth & RBAC when auth/PayOS enabled, validates HTTPS + `ALLOWED_ORIGINS`, verifies order exists/unpaid and matches `ntrip_payments.amount_vnd`. |
| SMP16-02 | **P0** | `api/v5/payments/payos/webhook.ts` | Did not validate `body.data.orderCode` as a positive safe integer before DB query, and called `ntrip_record_payment_webhook_atomic` (PAID transition) even for non-`00` payment codes. | **FIXED** — Validates `orderCode` strictly and returns `paymentStatus: 'FAILED'` without invoking the atomic PAID RPC when `!result.accepted`. |
| SMP16-03 | **P1** | `server/lib/payos.ts` | Outbound PayOS `fetch` calls lacked request timeouts; failed (`code !== '00'`) webhooks were added to in-process replay cache, risking cache poisoning if a valid settlement event arrived later. | **FIXED** — Added `AbortSignal.timeout(10_000)` on both PayOS calls; caches idempotency key only when `accepted === true`. |
| SMP16-04 | **P1** | `api/v5/bookings/[id]/cancel.ts` | Accepted arbitrary `bookingId` format and computed refund from client-supplied `collectedVnd`, `hoursBeforeStart`, and `policy`. | **FIXED** — Enforces `/^[a-zA-Z0-9_-]{3,80}$/` and fails closed (`503 SERVICE_NOT_CONFIGURED`) in `PRODUCTION` or real-DB mode until authoritative ledger lookup is executed. |
| SMP16-05 | **P1** | `src/config/pilotConfig.ts` | Missing configurable commercial pilot kill-switch, provider/category/destination allowlists, and order/daily/promo caps. | **FIXED** — Added `loadPilotConfig()` and `evaluatePilotBookingEligibility()` with `ENABLE_PILOT_MODE=false` default. |
| SMP16-06 | **P1** | `src/pages/PoliciesPage.tsx`, `src/App.tsx` | `/privacy` and `/terms` were short inline notices; consolidated 11-section commercial policy framework missing. | **FIXED** — Added `/policies` (and wired `/privacy` & `/terms`) with all 11 sections clearly marked **`DRAFT — Requires business-owner & legal review`**. |
| SMP16-07 | **P1** | `src/config/readinessMatrix.ts`, `src/pages/AdminPortalPage.tsx` | Admin Control Center lacked explicit `PASS` / `FAIL` / `BLOCKED` / `NOT CONFIGURED` / `NOT TESTED` evidence matrix. | **FIXED** — Added shared matrix and rendered live summary + table in `/admin` Control Center tab. |
| SMP16-08 | **P2** | External Live Integrations | Supabase, PayOS, Resend, Sentry, and Google Maps live keys are not provisioned in this environment. | **BLOCKED / NOT CONFIGURED** — Kept fail-closed and disabled in `PUBLIC_DEMO`. |
| SMP16-09 | **P2** | Remote CI & E2E | No `.git` remote/Vercel CLI and no local Playwright Chromium binary in container. | **BLOCKED** — Run remote push, Playwright desktop/mobile E2E, and live DB concurrency tests outside container. |

## Verification Boundaries
- Static analysis, TypeScript compilation, secret scanning, i18n parity, and Node unit/integration tests were executed directly in this workspace.
- Live database migrations, PayOS sandbox/live webhook round-trips, real email delivery, and Playwright Chromium browser tests were **NOT** executed here and remain marked honestly as `NOT CONFIGURED`, `BLOCKED`, or `NOT TESTED`.
