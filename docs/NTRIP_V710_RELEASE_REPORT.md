# NTrip V7.1.0 — Release Report

- **Release Target:** `NTrip V7.1.0` (`ntrip-static-v710`)
- **Verified Live Baseline:** `NTrip V7.0.4` on Vercel (`c8e57c8`, `PUBLIC_DEMO`, `COMMERCIAL_DISABLED`)
- **Public Demo Status:** **`GO` (Internal Build/Tests Verified; V7.1.0 Push Pending)**
- **Commercial Live Status:** **`NO-GO` (External Services `NOT_CONFIGURED` & Legal Sign-Off Pending)**
- **Architecture:** Independent NTrip web application (decoupled from NTrip Pro)

## Summary of Changes
1. **Verified Live Serverless API Runtime (Baseline V7.0.4 `c8e57c8`):**
   - Confirmed live on `https://ntrip-virid.vercel.app/` that the 99 explicit `.js` ESM relative import fixes resolved the prior V7.0.3 `500 FUNCTION_INVOCATION_FAILED` crash across all probed `/api/*` endpoints.
   - Updated `src/config/readinessMatrix.ts` Gate 02 (`Vercel Serverless API Runtime`) to **`PASS`** with exact HTTP status evidence.
2. **Expanded Four-Language Localization (`vi`, `en`, `zh`, `ja`):**
   - Added complete 4-locale dictionary sections (`localServicesUi`, `todayUi`, `passUi`, `plannerCat`, `plannerUi`) with matching `{placeholders}` across `src/locales/vi.ts`, `en.ts`, `zh.ts`, and `ja.ts`.
   - Wired localized keys across `src/pages/LocalServicesPages.tsx`, `src/pages/TodayPage.tsx`, `src/pages/PassPage.tsx`, and `src/pages/PlannerPage.tsx` (preserving prior V7.0.4 localization of `NearMeV2Page`, `HomePage`, `LocalMarketplaceHubPage`, and `UniversalSearchPage`).
   - Verified `CatalogItemDetailPage.tsx` already carries complete 4-locale copy.
3. **10-Industry & 4-Language E2E Coverage:**
   - Added `e2e/ntrip-v710-industries.spec.ts` covering all 10 business industries (`stays`, `coffee`, `restaurants`, `wellness`, `tours`, `mobility`, `workshops`, `tickets`, `local-products`, `packages`) and all 4 locales (`vi`, `en`, `zh`, `ja`) using deterministic `domcontentloaded` assertions (no `networkidle`, no weakened checks).
   - Preserved all 13 verified Smart Map 3.0 acceptance tests (`D1–D8`, `L1`, `L2`) and kept `NTripSmartMapCanvas.tsx` and `MapProvider.tsx` completely unmodified.
4. **Release Synchronization & Verification Suite #35:**
   - Synced `package.json`, `package-lock.json`, `public/sw.js` (`ntrip-static-v710`), `src/config/releaseMeta.ts`, `src/config/readinessMatrix.ts`, and `README.md` (updated from stale `v6.1.0`) to **`7.1.0`**.
   - Made `src/tests/ntripV704.test.ts` version checks forward-compatible with `7.x` and added `src/tests/ntripV710.test.ts` (35th automated suite).
5. **Documentation & Operational Honesty:**
   - Updated `docs/NTRIP_MASTER_SERVICE_SETUP.md` and `docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md` to V7.1.0 with live Vercel API verification status.
   - Added `docs/NTRIP_V710_RUNTIME_EVIDENCE.md`, `docs/NTRIP_V710_E2E_ACCEPTANCE_MATRIX.md`, and `docs/NTRIP_V710_REMAINING_BLOCKERS.md`.

## Constraints Honored
- `PUBLIC_DEMO` / `COMMERCIAL_DISABLED` preserved across all configs and APIs.
- Zero real payment charges, zero secrets committed, zero destructive database migrations, zero `continue-on-error` added to CI.
- Local container lacks a Git remote, Vercel CLI, and Chromium binary; GitHub push, V7.1.0 Preview deploy, and live Chromium runs are explicitly marked **`NOT_RUN`** rather than claimed passed.
