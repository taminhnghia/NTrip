# NTrip V6.0.0 — Automated Test & Verification Evidence

> This report records only checks actually executed in this workspace. Unexecuted external tests are marked honestly.

## Executed Checks (Run after final SMP16 edits)

| Check | Command | Status | Notes |
|---|---|---|---|
| Secret Scan | `npm run check:secrets` | Recorded in final run output | Scans source tree for leaked tokens/keys |
| 4-Locale i18n Parity | `npm run check:i18n` | Recorded in final run output | Verifies `vi`, `en`, `zh`, `ja` parity & static `t()` keys |
| TypeScript Strict Check | `lint_applet` (`tsc --noEmit`) | Recorded in final run output | Zero type errors required |
| Production Build | `compile_applet` (`vite build`) | Recorded in final run output | Emits `dist/build-meta.json` (`6.0.0`, `PUBLIC_DEMO`) |
| Unit & Integration Suites | `npm run test:run` | Recorded in final run output | 23 suites incl. new `src/tests/ntripV60Hardening.test.ts` (12 tests) |

## New Suite Added in SMP16
- `src/tests/ntripV60Hardening.test.ts` (`npm run test:v60h`): 12 tests covering:
  - PayOS create auth, HTTPS/origin allowlist, DB amount verification
  - PayOS webhook `orderCode` validation & skipping atomic PAID RPC on non-`00`
  - Replay cache safety for non-`00` notifications followed by `00`
  - Outbound PayOS `AbortSignal.timeout(10_000)`
  - Cancel endpoint `bookingId` validation & `PRODUCTION`/DB fail-closed behavior
  - Pilot config `PUBLIC_DEMO` lockout, allowlists, and VND caps
  - 11-section `/policies` page marked `DRAFT` and wired to `/privacy`, `/terms`, `/policies`
  - Readiness matrix honest `NO-GO` reporting
  - `.env.example` `PILOT_*` defaults

## NOT Executed in This Container
| Test | Status | Reason |
|---|---|---|
| Playwright Desktop & Mobile Chromium E2E | **BLOCKED** | Local container lacks Chromium binary; run in GitHub Actions after push |
| Live Supabase RLS & Concurrency Load Test | **NOT TESTED** | No live Supabase credentials provisioned |
| PayOS Sandbox / Live Webhook End-to-End | **NOT CONFIGURED** | No PayOS sandbox/live keys provisioned |
| Live Resend Email Inbox Delivery | **NOT CONFIGURED** | No `RESEND_API_KEY` provisioned |
| Live Sentry Error Alert Ingestion | **NOT CONFIGURED** | No `SENTRY_DSN` provisioned |
| PostgreSQL Point-in-Time Restore Drill | **NOT TESTED** | Awaits live Supabase project |
