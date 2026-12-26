# NTrip V7.1.2 — Go-Live Checklist

## Stage A — Public Demo (`GO` upon pushing V7.1.2)
- [x] Version synced (`7.1.2` / `ntrip-static-v712`)
- [x] Zero leaked hardcoded Vietnamese UI strings (`0` across all `82` TSX files; `2,244` balanced keys)
- [x] `npm run check:secrets`, `check:version`, `check:i18n`, `check:hardcoded-i18n`, `check:data`, `tsc --noEmit`, `vite build` pass
- [x] **37/37** unit & integration suites pass
- [x] **120/120** real Chromium Playwright E2E tests pass (incl. Smart Map L1/L2 live)
- [x] `liveCheckoutCount === 0`, `PUBLIC_DEMO` / `COMMERCIAL_DISABLED`, independent from NTrip Pro
- [ ] Push V7.1.2 to GitHub and verify live Vercel `/build-meta.json` (`7.1.2`) and `/sw.js` (`ntrip-static-v712`)

## Stage B — Staging Activation (`NOT_CONFIGURED`)
- [ ] Provision independent NTrip Staging Supabase project
- [ ] Apply SQL migrations `0001`, `0002`, `0004`, `0005`, `0006`, `0007` (skip `0003`)
- [ ] Configure `STAGING` environment variables in Vercel Preview scope
- [ ] Verify Supabase Auth callbacks & 8-role RBAC (`401`/`403`)
- [ ] Run concurrency, double-booking, idempotency, and pilot-limit tests against Staging PostgreSQL
- [ ] Run PayOS **Sandbox** webhook verification (HMAC valid/invalid, replay, amount mismatch, refund ledger)
- [ ] Verify Resend SPF/DKIM/DMARC & send test email across all 10 templates
- [ ] Configure `SENTRY_DSN` & verify PII scrubbing
- [ ] Configure `CRON_SECRET` & verify scheduled `/api/v6/jobs/run`
- [ ] Complete backup & point-in-time restore drill on Staging

## Stage C — Legal & Policy Sign-Off (`BLOCKED` — All 11 Sections Remain `DRAFT`)
Review and approve every section in `src/pages/PoliciesPage.tsx` with legal counsel before enabling commercial transactions:
1. Terms of Service
2. Privacy Policy
3. Booking Conditions
4. Cancellation Policy
5. Refund Policy
6. Provider Responsibilities
7. Complaints Handling
8. Dispute Resolution
9. Payment Terms
10. Loyalty & Rewards Terms
11. Affiliate & Creator Terms

## Stage D — Closed Commercial Pilot → General Launch (`NO-GO` until Stages B & C pass)
- [ ] Separate Production Supabase project, domain HTTPS, `ALLOWED_ORIGINS`, `ALLOW_DEMO_DATA=false`
- [ ] Enable `ENABLE_PILOT_MODE=true` with strict allowlists, order cap, daily cap, and promo budget cap
- [ ] Keep `ENABLE_MONETARY_REWARDS_REDEMPTION=false` and `ENABLE_AUTO_AFFILIATE_PAYOUTS=false` until approved
- [ ] Run first live reconciliation & refund drill before removing pilot allowlists
