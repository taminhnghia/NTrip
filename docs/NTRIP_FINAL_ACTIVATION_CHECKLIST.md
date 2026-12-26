# NTrip V7.1.0 — Final Activation Checklist

Use this single checklist when transitioning from **NTrip V7.1.0 (`PUBLIC_DEMO` / `COMMERCIAL_DISABLED`)** to **Staging / Commercial Pilot / Commercial Launch**.

---

## GATE 1 — Software Complete (Automated Internal Baseline)
- [x] `npm install --package-lock-only --no-audit --no-fund && npm ci --dry-run` passes
- [x] `npm run check:secrets` reports 0 hardcoded credentials
- [x] `npm run check:version` reports exact sync (`v7.1.0`, `ntrip-static-v710`)
- [x] `npm run check:i18n` passes 4-locale parity (`vi`, `en`, `zh`, `ja`)
- [x] `npm run check:data` validates 50 destinations + 2,400 catalog listings = 2,450 total records
- [x] `tsc --noEmit` and Vite production build succeed (MapLibre worker `.mjs` emitted)
- [x] All **35** unit and integration test suites pass (including V6.3.0–V7.1.0)
- [x] All 99 relative imports across 31 `api/` & `server/` files use explicit `.js` ESM specifiers
- [x] Zero live-checkout eligible synthetic demo records (`liveCheckoutCount === 0`)

## GATE 2 — Public Demo Ready (V7.0.4 Live Verified; V7.1.0 Ready to Push)
- [x] V7.0.4 commit `c8e57c8` verified live on Vercel (`build-meta.json`: `7.0.4`, `/sw.js`: `ntrip-static-v704`, `PUBLIC_DEMO`)
- [x] Live Vercel serverless APIs verified: `GET /api/v5/health` → **HTTP 200**, `GET /api/v6/control-center` → **HTTP 200**, protected/disabled endpoints fail closed (`400`/`401`/`405`/`503`)
- [x] Localized core UIs across `vi`, `en`, `zh`, `ja`: `NearMeV2Page`, `HomePage`, `LocalMarketplaceHubPage`, `UniversalSearchPage`, `LocalServicesPages`, `TodayPage`, `PassPage`, and `PlannerPage`
- [x] Added 10-industry + 4-language Playwright E2E spec (`e2e/ntrip-v710-industries.spec.ts`)
- [ ] Push V7.1.0 commit to GitHub remote & confirm CI passes all jobs (including Chromium E2E)
- [ ] Verify live Vercel `build-meta.json` reports `version: "7.1.0"` and `/sw.js` reports `ntrip-static-v710`

## GATE 3 — Configuration Ready (`VERIFIED` Docs / `NOT_CONFIGURED` Services)
- [x] Exact source-extracted env var inventory documented in `.env.example` and `src/config/envWizard.ts`
- [x] Unified Service Configuration Wizard live inside Admin → Production Control Center (`NOT_CONFIGURED`, `CONFIGURED_UNVERIFIED`, `VERIFIED`, `FAILED`, `OPTIONAL_DISABLED`)
- [x] Consolidated setup guide updated at `docs/NTRIP_MASTER_SERVICE_SETUP.md` (PayOS webhook path `/api/v5/payments/payos/webhook`)
- [x] Safe server-side health checks expose zero secret values

## GATE 4 — Commercial Activation (Reserved for Project Owner — Currently NO-GO)
- [ ] `[NOT_CONFIGURED]` Provision independent NTrip Supabase project (separate from NTrip Pro)
- [ ] `[NOT_CONFIGURED]` Apply migrations `0001`, `0002`, `0004`, `0005`, `0006`, `0007` on **Staging** (skip `0003`)
- [ ] `[NOT_CONFIGURED]` Run concurrency / double-booking / pilot-limit race tests against Staging PostgreSQL
- [ ] `[NOT_CONFIGURED]` Configure Supabase Auth URLs, JWT enforcement, and verify 8-role RBAC (`401`/`403` tests)
- [ ] `[NOT_CONFIGURED]` Configure PayOS Sandbox credentials & register `https://<YOUR_DOMAIN>/api/v5/payments/payos/webhook`; verify HMAC signature, replay idempotency, amount mismatch rejection, and refund ledger settlement
- [ ] `[NOT_CONFIGURED]` Configure Resend API key and verify Domain SPF/DKIM/DMARC; test transactional email delivery
- [ ] `[NOT_CONFIGURED]` Configure `SENTRY_DSN` and confirm PII scrubbing + alert routing
- [ ] `[NOT_CONFIGURED]` Configure `CRON_SECRET` and verify scheduled `/api/v6/jobs/run` execution
- [ ] `[NOT_CONFIGURED]` Complete backup & point-in-time restore drill on Staging
- [ ] `[OPTIONAL_DISABLED]` Keep `GEMINI_API_KEY`, `ENABLE_NTRIP_PRO_SYNC`, analytics, and `VITE_ENABLE_INDEXING` off until approved
- [ ] `[NOT_CONFIGURED]` Obtain legal & business-owner sign-off on all 11 draft sections at `/policies`
- [ ] `[OPTIONAL_DISABLED]` Keep `ENABLE_MONETARY_REWARDS_REDEMPTION=false` and `ENABLE_AUTO_AFFILIATE_PAYOUTS=false` until approved
- [ ] `[NOT_CONFIGURED]` Complete closed **Commercial Pilot** (`ENABLE_PILOT_MODE=true` with allowlists & caps) before opening general traffic
