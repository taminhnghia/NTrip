# NTrip V7.1.1 — Final Activation Checklist

Use this single checklist when transitioning from **NTrip V7.1.1 (`PUBLIC_DEMO` / `COMMERCIAL_DISABLED`)** to **Staging / Commercial Pilot / Commercial Launch**.

---

## GATE 1 — Software Complete (Automated Internal Baseline)
- [x] `npm install --package-lock-only --no-audit --no-fund && npm ci --dry-run` passes
- [x] `npm run check:secrets` reports 0 hardcoded credentials
- [x] `npm run check:version` reports exact sync (`v7.1.1`, `ntrip-static-v711`)
- [x] `npm run check:i18n` passes 4-locale parity (`2,091` keys across `vi`, `en`, `zh`, `ja`)
- [x] `npm run check:hardcoded-i18n` reports `0` violations across strict core files
- [x] `npm run check:data` validates 50 destinations + 2,400 catalog listings = 2,450 total records
- [x] `tsc --noEmit` and Vite production build succeed (MapLibre worker `.mjs` emitted)
- [x] All **36** unit and integration test suites pass (including V6.3.0–V7.1.1)
- [x] All relative imports across `api/` & `server/` use explicit `.js` ESM specifiers
- [x] Zero live-checkout eligible synthetic demo records (`liveCheckoutCount === 0`)

## GATE 2 — Public Demo Ready (V7.1.0 Live Verified; V7.1.1 Ready to Push)
- [x] V7.1.0 commit `ec07b3a` verified live on Vercel (`build-meta.json`: `7.1.0`, `/sw.js`: `ntrip-static-v710`, `PUBLIC_DEMO`)
- [x] Live Vercel serverless APIs verified: `GET /api/v5/health` → **HTTP 200**, `GET /api/v6/control-center` → **HTTP 200**, protected/disabled endpoints fail closed (`400`/`401`/`405`/`503`)
- [x] Localized core UIs across `vi`, `en`, `zh`, `ja`: `HubPages`, `CommerceV2Pages`, `GrowthV2Pages`, `MobilityV2Pages`, `NaviAIPage`, `EntityStates`, `DiscoverAroundHotel`, plus V7.1.0 core pages
- [x] Added 10-industry booking acceptance Playwright E2E spec (`e2e/ntrip-v711-booking-acceptance.spec.ts`)
- [ ] Push V7.1.1 commit to GitHub remote & confirm CI passes all jobs (including Chromium E2E)
- [ ] Verify live Vercel `build-meta.json` reports `version: "7.1.1"` and `/sw.js` reports `ntrip-static-v711`

## GATE 3 — Configuration Ready (`VERIFIED` Docs / `NOT_CONFIGURED` Services)
- [x] Exact source-extracted env var inventory documented in `.env.example` and `src/config/envWizard.ts`
- [x] Guided 9-service One-Time Service Activation Wizard live inside Admin → Production Control Center (`ServiceActivationWizard.tsx`) with safe Demo Reset action
- [x] Consolidated setup guides updated at `docs/NTRIP_MASTER_SERVICE_SETUP.md` and `docs/NTRIP_V711_SERVICE_CONFIGURATION_MASTER.md`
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
