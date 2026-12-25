# NTrip V7.0.2 — Final Activation Checklist

Use this single checklist when transitioning from **V7.0.2 Software Acceptance Candidate (`PUBLIC_DEMO`)** to **Staging / Commercial Pilot / Commercial Launch**.

---

## GATE 1 — Software Complete (Automated Internal Baseline)
- [x] `npm install --package-lock-only --no-audit --no-fund && npm ci --dry-run` passes
- [x] `npm run check:secrets` reports 0 hardcoded credentials
- [x] `npm run check:version` reports exact sync (`v7.0.2`, `ntrip-static-v702`)
- [x] `npm run check:i18n` passes 4-locale parity (`vi`, `en`, `zh`, `ja`)
- [x] `npm run check:data` validates 50 destinations + 2,400 catalog listings = 2,450 total records
- [x] `tsc --noEmit` and Vite production build succeed (MapLibre worker `.mjs` emitted)
- [x] All **32** unit and integration test suites pass (including V6.3.0, V6.4.0, V6.5.0, V7.0.0, V7.0.1, V7.0.2)
- [x] Zero live-checkout eligible synthetic demo records (`liveCheckoutCount === 0`)

## GATE 2 — Public Demo Ready
- [x] Previous V7.0.1 Vercel deployment verified live (`build-meta.json`, `sw.js` `no-cache`, worker `.mjs` HTTP 200 JS MIME, OpenFreeMap & OSM HTTP 200)
- [ ] Push V7.0.2 commit to GitHub remote
- [ ] Confirm GitHub Actions CI passes `smoke`, `desktop`, `mobile`, and dedicated `browser_map` (`@map-deterministic`) suites
- [ ] Review `@map-live` screenshots, worker network diagnostics, and live OpenFreeMap/OSM rendering in CI artifacts
- [ ] Verify live Vercel deployment alias serves `version: "7.0.2"` and `footer` displays `NTrip v7.0.2`
- [ ] Confirm `NTRIP_ENV=PUBLIC_DEMO`, `ENABLE_REAL_PAYMENTS=false`, and demo disclosures remain active

## GATE 3 — Configuration Ready
- [x] Exact source-extracted env var inventory documented in `.env.example` and `src/config/envWizard.ts`
- [x] Unified Service Configuration Wizard live inside Admin → Production Control Center (`NOT_CONFIGURED`, `CONFIGURED_UNVERIFIED`, `VERIFIED`, `FAILED`, `OPTIONAL_DISABLED`)
- [x] Consolidated setup guide available at `docs/NTRIP_MASTER_SERVICE_SETUP.md`
- [x] Safe server-side health checks expose zero secret values

## GATE 4 — Commercial Activation (Reserved for Project Owner — Currently NO-GO)
- [ ] Provision independent NTrip Supabase project (separate from NTrip Pro)
- [ ] Apply migrations `0001`, `0002`, `0004`, `0005`, `0006`, `0007` on **Staging** (skip `0003`)
- [ ] Run concurrency / double-booking / pilot-limit race tests against Staging PostgreSQL
- [ ] Configure Supabase Auth URLs, JWT enforcement, and verify 8-role RBAC (`401`/`403` tests)
- [ ] Configure PayOS Sandbox credentials; verify HMAC signature, replay idempotency, amount mismatch rejection, and refund ledger settlement rules
- [ ] Configure Resend API key and verify Domain SPF/DKIM/DMARC; test transactional email delivery
- [ ] Configure `SENTRY_DSN` and confirm PII scrubbing + alert routing
- [ ] Configure `CRON_SECRET` and verify scheduled `/api/v6/jobs/run` execution
- [ ] Complete backup & point-in-time restore drill on Staging
- [ ] Obtain legal & business-owner sign-off on all 11 draft sections at `/policies`
- [ ] Keep `ENABLE_MONETARY_REWARDS_REDEMPTION=false` and `ENABLE_AUTO_AFFILIATE_PAYOUTS=false` until approved
- [ ] Complete closed **Commercial Pilot** (`ENABLE_PILOT_MODE=true` with allowlists & caps) before opening general traffic
