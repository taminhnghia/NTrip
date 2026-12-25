# NTrip V6.1.0 — Commercial Go-Live Checklist

## 1. Code & Local Verification (`PASS`)
- [x] J30 and legacy E2E hardcoded version assertions replaced with canonical `readReleaseMetadata().footerLabel`.
- [x] `npm run check:version` (`v6.1.0 | SW=ntrip-static-v610 | footer="NTrip v6.1.0"`).
- [x] `npm run check:secrets` (`0` findings) & `npm audit` (`0` vulnerabilities).
- [x] `npm run check:i18n` (`1521` keys × `vi`/`en`/`zh`/`ja`).
- [x] `tsc --noEmit` (`exit 0`) & `vite build` (`PASS`).
- [x] `npm run test:run` (`25` suites, `469` passing assertions, `0` failures).
- [x] Migrations `0001`–`0007` authored (atomic checkout+pilot RPC, refund state machine, email outbox, role guard, RPC revokes).

## 2. Mandatory External Gates (`BLOCKED` / `NOT CONFIGURED` / `NOT TESTED`)
- [ ] Push V6.1.0 commit to GitHub and verify all CI jobs green (incl. Playwright 30/30 desktop + mobile + smoke).
- [ ] Confirm Vercel `build-meta.json` matches release commit & version `6.1.0`.
- [ ] Provision dedicated NTrip Supabase project and apply `0001 -> 0002 -> 0004 -> 0005 -> 0006 -> 0007` (skip `0003`).
- [ ] Execute live PostgreSQL concurrency, RLS, cancellation, refund transition, and pilot limit tests on Staging.
- [ ] Execute Staging backup & point-in-time restore drill.
- [ ] Configure PayOS credentials & complete approved low-value live pilot payment + refund settlement test.
- [ ] Verify Resend sender domain (SPF/DKIM) & confirm real email acceptance/delivery logging.
- [ ] Configure `SENTRY_DSN` and external cron scheduler targeting `/api/v6/jobs/run`.
- [ ] Obtain legal & business-owner sign-off on `/policies` (remove `DRAFT` status only after approval).
