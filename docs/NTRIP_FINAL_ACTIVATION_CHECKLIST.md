# NTrip V7.1.2 — Final Activation Checklist

Use this single checklist when transitioning from **NTrip V7.1.2 (`PUBLIC_DEMO` / `COMMERCIAL_DISABLED`)** to **Staging / Commercial Pilot / Commercial Launch**.

---

## GATE 1 — Software Complete (Automated Internal Baseline)
- [x] `npm install --package-lock-only --no-audit --no-fund && npm ci --dry-run` passes
- [x] `npm run check:secrets` reports 0 hardcoded credentials
- [x] `npm run check:version` reports exact sync (`v7.1.2`, `ntrip-static-v712`)
- [x] `npm run check:i18n` passes 4-locale parity (**2,244** keys across `vi`, `en`, `zh`, `ja`; **1,914** static usage keys)
- [x] `npm run check:hardcoded-i18n` reports **0 leaked violations** across ALL **82** TSX files in `src/pages/` and `src/components/`
- [x] `npm run check:data` validates 50 destinations + 2,400 catalog listings = 2,450 total records
- [x] `tsc --noEmit` (`lint_applet`) and Vite production build (`compile_applet`) succeed
- [x] All **37** unit and integration test suites pass (including V6.3.0–V7.1.2)
- [x] Real Playwright Chromium E2E: **120/120 PASS** (`smoke` 36/36, `desktop` 30/30, `mobile` 10/10, `map` 13/13 incl. live L1/L2, `v710` 14/14, `v711` 17/17)
- [x] All relative imports across `api/` & `server/` use explicit `.js` ESM specifiers
- [x] Zero live-checkout eligible synthetic demo records (`liveCheckoutCount === 0`)

## GATE 2 — Public Demo Ready (V7.1.1 Live Verified; V7.1.2 Ready to Push)
- [x] V7.1.1 commit `cc8621f` verified live on Vercel (`build-meta.json`: `7.1.1`, `/sw.js`: `ntrip-static-v711`, `PUBLIC_DEMO`)
- [x] Live Vercel serverless APIs verified: `GET /api/v5/health` → **HTTP 200**, `GET /api/v6/control-center` → **HTTP 200**, protected/disabled endpoints fail closed (`400`/`401`/`405`/`503`)
- [x] Zero leaked hardcoded Vietnamese strings across the entire React UI (`LocalV2Pages`, `UniversalSearchPage`, `TodayPage`, `CartCheckoutPages`, `MobileBookingSheet`, `ErrorBoundary`, etc.)
- [ ] Push V7.1.2 commit to GitHub remote & confirm CI green
- [ ] Verify live Vercel `build-meta.json` reports `version: "7.1.2"` and `/sw.js` reports `ntrip-static-v712`

## GATE 3 — Configuration Ready (`VERIFIED` Docs / `NOT_CONFIGURED` Services)
- [x] Exact source-extracted env var inventory documented in `.env.example` and `src/config/envWizard.ts`
- [x] Enhanced 9-service One-Time Service Activation Wizard live inside Admin → Production Control Center (`ServiceActivationWizard.tsx`) with required values, where to obtain, where to configure, Preview vs Prod separation, safe probes, and inline Demo Reset
- [x] Consolidated setup guides updated at `docs/NTRIP_MASTER_SERVICE_SETUP.md` and `docs/NTRIP_V712_SERVICE_SETUP_MASTER.md`
- [x] Safe server-side health checks expose zero secret values and zero credentials stored in `localStorage`

## GATE 4 — Commercial Activation (Reserved for Project Owner — Currently `NO-GO`)
- [ ] `[NOT_CONFIGURED]` Provision independent NTrip Supabase project (separate from NTrip Pro)
- [ ] `[NOT_CONFIGURED]` Apply migrations `0001`, `0002`, `0004`, `0005`, `0006`, `0007` on **Staging** (skip `0003`)
- [ ] `[NOT_CONFIGURED]` Run concurrency / double-booking / pilot-limit race tests against Staging PostgreSQL
- [ ] `[NOT_CONFIGURED]` Configure Supabase Auth URLs, JWT enforcement, and verify 8-role RBAC (`401`/`403` tests)
- [ ] `[NOT_CONFIGURED]` Configure PayOS Sandbox credentials & register `https://<YOUR_DOMAIN>/api/v5/payments/payos/webhook`; verify HMAC signature, replay idempotency, amount mismatch rejection, and refund ledger settlement
- [ ] `[NOT_CONFIGURED]` Configure Resend API key and verify Domain SPF/DKIM/DMARC; test all 10 transactional email templates
- [ ] `[NOT_CONFIGURED]` Configure `SENTRY_DSN` and confirm PII scrubbing + alert routing
- [ ] `[NOT_CONFIGURED]` Configure `CRON_SECRET` and verify scheduled `/api/v6/jobs/run` execution
- [ ] `[NOT_CONFIGURED]` Complete backup & point-in-time restore drill on Staging
- [ ] `[OPTIONAL_DISABLED]` Keep `GEMINI_API_KEY`, `ENABLE_NTRIP_PRO_SYNC`, analytics, and `VITE_ENABLE_INDEXING` off until approved
- [ ] `[BLOCKED]` Obtain legal & business-owner sign-off on all 11 DRAFT sections at `/policies`
- [ ] `[OPTIONAL_DISABLED]` Keep `ENABLE_MONETARY_REWARDS_REDEMPTION=false` and `ENABLE_AUTO_AFFILIATE_PAYOUTS=false` until approved
- [ ] `[NOT_CONFIGURED]` Complete closed **Commercial Pilot** (`ENABLE_PILOT_MODE=true` with allowlists & caps) before opening general traffic
