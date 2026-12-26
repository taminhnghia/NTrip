# NTrip V7.0.4 — Final Software Freeze Report

**Release Version:** `7.0.4` (`ntrip-static-v704`)  
**Previous Live Baseline:** `V7.0.3` (`ff42bd9edcb22c28657e0f1c3deff01828b74cc6`, CI `51789645447` — **8/8** jobs passed, **13/13** map tests passed)  
**Target State:** Final Software Freeze Candidate (`PUBLIC_DEMO` · `COMMERCIAL_DISABLED`)  
**Live Deployment:** https://ntrip-virid.vercel.app/ (currently serving `7.0.3` until `7.0.4` is pushed)

---

## 1. Confirmed Fixes Applied in V7.0.4

1. **Vercel Serverless API ESM Compatibility Fix (Critical):**
   - **Root Cause Found:** `package.json` specifies `"type": "module"`, yet **99 relative imports across 31 files** in `api/` and `server/` omitted explicit `.js` extensions. Local `tsx` execution succeeded (`GET /api/v5/health` → `200`, `GET /api/v6/control-center` → `200`), whereas live Vercel Node ESM returned `HTTP 500 FUNCTION_INVOCATION_FAILED` (`sin1::ts6xp-1798272475194-aa1dc40150fd`).
   - **Fix Applied:** Converted all **99** extensionless relative imports inside `api/` and `server/` (including all 10 cross-imports to zero-dependency `src/config/serverEnv.js` and `src/config/pilotConfig.js`) to explicit `.js` ESM specifiers.
   - **Status:** Verified locally via `tsc --noEmit`, `vite build`, and direct `tsx` handler invocation (`200`). Live Vercel re-probe awaits pushing `V7.0.4`.

2. **High-Visibility 4-Locale Localization (`vi`, `en`, `zh`, `ja`):**
   - `HomePage.tsx`: Localized 12-service quick strip + `aria-label` via `homeServices.*`.
   - `LocalMarketplaceHubPage` (`LocalV2Pages.tsx`): Localized hero, CTAs, 8 service shortcut cards, featured workshops heading, `View all`, and `/person` via `localHub.*`.
   - `NearMeV2Page` (`LocalV2Pages.tsx`): Geolocation granted/fallback notices, controls, empty state, and card distance/coordinate labels localized via `nearMeV2.*` (preserving exact Vietnamese text so `D7a–D7d` stay green).
   - `UniversalSearchPage.tsx`: Localized search placeholder, destination/sort dropdowns, submit button, suggestions label, and all 12 category tabs via `searchUi.*`.
   - **Honest Remaining Secondary VI Debt:** Secondary demo sub-pages (`MobilityV2Pages.tsx`, `GrowthV2Pages.tsx`, `HubPages.tsx`, `CommerceV2Pages.tsx`, `PlannerPage.tsx`, `NaviAIPage.tsx`, `CatalogItemDetailPage.tsx` fallback copy) still contain Vietnamese demo strings and are tracked cleanly as non-blocking demo polish for post-freeze iteration if desired.

3. **Version & Cache Synchronization:**
   - Updated `package.json`, `package-lock.json`, `public/sw.js` (`ntrip-static-v704`), `src/config/releaseMeta.ts`, `src/config/readinessMatrix.ts`, and `src/tests/ntripV703.test.ts` (forward-compatible `7.0.3+` regex).
   - Added 34th automated suite: `src/tests/ntripV704.test.ts` (`npm run test:v704`).

---

## 2. Executed Tests vs Untested Runtime Checks

### Executed & Verified in This Container
- `npm install --package-lock-only --no-audit --no-fund && npm ci --dry-run` → **PASS**
- `npm run check:secrets` → **PASS** (0 findings)
- `npm run check:version` → **PASS** (`v7.0.4`, `ntrip-static-v704`)
- `npm run check:i18n` → **PASS** (full key + placeholder parity across `vi`, `en`, `zh`, `ja`)
- `npm run check:data` → **PASS** (50 destinations + 2,400 catalog listings = 2,450 total, `liveCheckoutCount === 0`)
- `tsc --noEmit` & Vite production build → **PASS** (MapLibre worker `.mjs` emitted)
- All **34/34** unit & integration test suites (`npm run test:run`) → **PASS**
- Local API handler smoke invocation (`api/v5/health.ts` & `api/v6/control-center.ts`) → **HTTP 200**
- Live HTTP probes against V7.0.3 Vercel (`build-meta.json`: `7.0.3` / `ff42bd9`, `/sw.js`: `ntrip-static-v703`, 20/20 SPA routes `HTTP 200`) → **PASS** (SPA) / **HTTP 500** (`/api/*` prior to V7.0.4 push)

### Not Executed in This Container (Requires GitHub Push / External Environment)
- Chromium Playwright re-execution on V7.0.4 (`desktop`, `mobile`, `smoke`, `browser_map`, `browser_map_live`): no Chromium binary in `~/.cache/ms-playwright/b`. Prior baseline `V7.0.3` (`ff42bd9`) passed **8/8** CI jobs and **13/13** map tests in GitHub Actions run `51789645447`.
- Live Vercel verification of `V7.0.4` `/api/v5/health` returning `200`.
- Live PostgreSQL migrations (`0001`, `0002`, `0004`, `0005`, `0006`, `0007`), Supabase Auth RBAC `401`/`403`, PayOS sandbox webhook settlement, Resend email delivery, Sentry alert routing, and restore drill.

---

## 3. Audit Summary (10 Industries, Roles, Maps, Security)

- **10 Business Industries Verified (Static + 34 Suites):** `stays`, `coffee`, `restaurants`, `wellness`, `tours`, `mobility`, `workshops`, `tickets`, `local_retail`, `packages` — 2,400 canonical listings + 50 destinations, 0 live-checkout synthetic demo records.
- **Smart Map 3.0 (Untouched Baseline):** `NTripSmartMapCanvas.tsx` & `MapProvider.tsx` unchanged from CI `51789645447` (11/11 deterministic + 2/2 live map tests passed). Direct map canvas on stays, near-me, map, universal search, and catalog item details; zero paid map keys required.
- **Customer, Partner & Admin Workspaces:** All primary routes verified HTTP `200` on Vercel; NTrip operates 100% independently from NTrip Pro (`ENABLE_NTRIP_PRO_SYNC=false`).
- **Database, Auth, Payments & Security:** 45 `ENABLE ROW LEVEL SECURITY` statements across migrations; PayOS webhook uses `timingSafeEqual` HMAC-SHA256, DB-authoritative `expectedAmountVnd`, and deferred replay cache (`/api/v5/payments/payos/webhook`); refund transitions guarded by `finance`/`admin`/`super_admin`; background jobs protected by timing-safe `CRON_SECRET`.

---

## 4. Final Freeze Decisions

| Track | Decision | Next Step |
| --- | --- | --- |
| **Software Freeze (Codebase V7.0.4)** | **GO (Candidate)** | Push V7.0.4 to GitHub, confirm CI 8/8 green, and verify live Vercel `/api/v5/health` returns `200`. |
| **Public Demo (`PUBLIC_DEMO`)** | **GO** | Currently live on V7.0.3 (`ff42bd9`), ready to promote V7.0.4 on push. |
| **Commercial Activation** | **NO-GO** | Proceed to Phase 0–7 one-time setup in `docs/NTRIP_MASTER_SERVICE_SETUP.md` and `docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md` only after owner approval. |
