# NTrip V6.0.0 — Automated QA & Test Report

*All figures below reflect actual commands executed in this environment. No unexecuted checks are marked PASS.*

## 1. Executed & Passed
| Check | Command | Result |
| --- | --- | --- |
| Lockfile Sync | `npm install --package-lock-only` | **PASS** (`6.0.0`) |
| Secret Scan | `npm run check:secrets` | **PASS** (0 hardcoded credentials) |
| i18n Parity (`vi`, `en`, `zh`, `ja`) | `npm run check:i18n` | **PASS** (1,521 keys × 4 locales, 1,224 static `t()` keys) |
| Dependency Audit | `npm audit --audit-level=moderate` | **PASS** (0 vulnerabilities) |
| Unit & Integration Suites | `npm run test:run` | **PASS** (`EXIT_CODE=0`, 22 suites, **431 tests** incl. `ntripV60.test.ts` 14/14) |
| Production Build | `vite build` | **PASS** (`dist/build-meta.json` version `6.0.0`) |
| TypeScript Check | `tsc --noEmit` | **PASS** after adding `support` role to `server/lib/auth.ts` |

## 2. Blocked / Not Executed Locally (Explicit Environmental Blockers)
| Check | Status | Blocker |
| --- | --- | --- |
| Playwright Smoke / Desktop / Mobile E2E (`6.0.0`) | **BLOCKED** | Playwright Chromium binary is not installed in this container |
| Live Supabase RLS & RPC Concurrency Tests | **BLOCKED** | No live `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` provisioned |
| Live PayOS Sandbox Webhook Round-Trip | **BLOCKED** | No PayOS sandbox merchant credentials configured |
| Live Resend Email Delivery (10 templates) | **BLOCKED** | No `RESEND_API_KEY` configured |
| Live Sentry Event Ingestion & PII Redaction Check | **BLOCKED** | No `SENTRY_DSN` configured |
| Remote GitHub Actions CI & Vercel `6.0.0` Verification | **BLOCKED** | No `.git` repository/push remote inside this container |
