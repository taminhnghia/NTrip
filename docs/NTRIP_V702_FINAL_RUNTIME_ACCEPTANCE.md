# NTrip V7.0.2 — Final Map Runtime Verification & Software Acceptance Report

- **Release**: `NTrip v7.0.2` (`SW = ntrip-static-v702`)
- **Mode**: `PUBLIC_DEMO` / `COMMERCIAL_DISABLED` (NTrip independent from NTrip Pro)
- **Scope**: SMP101–110 (Final Map Runtime Verification, Regression Recovery & Dedicated CI Gate)
- **Baseline Deployment Inspected**: `https://ntrip-virid.vercel.app/` (`version: 7.0.1`, `commit: 94a774e`, `environment: PUBLIC_DEMO`, `builtAt: 2026-12-25T10:38:29.629Z`)

---

## 1. Live Production HTTP Verification Evidence (SMP101)

Verified directly via HTTP probes from this container against the live V7.0.1 Vercel deployment and external map providers:

| Endpoint | HTTP Status | Key Headers / Payload | Status |
| --- | --- | --- | --- |
| `https://ntrip-virid.vercel.app/build-meta.json` | `200` | `version: "7.0.1"`, `commit: "94a774e"`, `environment: "PUBLIC_DEMO"` | VERIFIED (pre-V7.0.2) |
| `https://ntrip-virid.vercel.app/sw.js` | `200` | `cache-control: no-cache, no-store, must-revalidate`, `content-type: application/javascript; charset=utf-8`, `CACHE_NAME = 'ntrip-static-v701'` | VERIFIED |
| `https://ntrip-virid.vercel.app/assets/maplibre-gl-worker-CLgqgpg1.mjs` | `200` | `content-type: application/javascript; charset=utf-8`, `content-length: 506836`, `cache-control: public, max-age=31536000, immutable`, `x-content-type-options: nosniff` | VERIFIED |
| `https://tiles.openfreemap.org/styles/liberty` | `200` | `content-type: application/json`, `x-content-type-options: nosniff` | VERIFIED |
| `https://tile.openstreetmap.org/5/25/14.png` | `200` | `content-type: image/png` | VERIFIED |

> **Important honesty note**: HTTP 200 proves network delivery, MIME types, and cache invalidation — it does **not** prove WebGL/canvas pixel rendering in a real browser.

---

## 2. Confirmed Defects Found & Fixed in V7.0.2

1. **SMP102 — E2E Worker Response False Positive (`e2e/ntrip-map-acceptance.spec.ts`)**:
   - Previous test iterated over `workerResponses` without requiring `workerResponses.length > 0`.
   - Fixed by separating `@map-deterministic` and `@map-live`, requiring `expect(diag.workerResponses.length).toBeGreaterThan(0)`, HTTP `200`, JS MIME, `data-worker-status="loaded"`, and zero worker console errors when WebGL is supported (explicit `test.skip(!webglOk)` instead of falsely passing when GPU/WebGL is absent).
2. **SMP103 — Premature/Faked Basemap Readiness (`NTripSmartMapCanvas.tsx`)**:
   - Removed `tilesLoaded: Math.max(vectorTileCount, 1)` fake floor; now reports actual `vectorTileCount`.
   - Separated diagnostic attributes: `data-container-mounted`, `data-engine-initialized`, `data-style-loaded`, `data-worker-status`, `data-basemap-source-ready`, `data-map-rendered`, `data-markers-rendered`, `data-tiles-loaded`, `data-tile-errors`, and `data-map-ready` (strictly requiring `(VECTOR_READY || RASTER_READY) && mapRendered`).
3. **SMP104 — Retry Timer & Stale Callback Race Condition (`NTripSmartMapCanvas.tsx`)**:
   - Previous automatic retry called `initMapLibre()` without clearing the previous attempt's timeout timer or rotating an attempt-specific generation token.
   - Added isolated `vectorAttemptGen`, `rasterAttemptGen`, `vectorTimers`, `rasterTimers`, and `sharedTimers` with per-attempt `isAttemptStale()` / `isRasterStale()` guards, immediate timer clearing on retry/fallback, absolute `new URL(rawUrl, window.location.origin).href` worker URL resolution, accurate `workerStatus: 'error'` on worker errors, and `tileEl.naturalWidth > 0 && tileEl.naturalHeight > 0` check on Leaflet `tileload`.
4. **SMP105 — Leaflet Fallback Verification (`e2e/ntrip-map-acceptance.spec.ts`)**:
   - `@map-deterministic` tests mock `https://tile.openstreetmap.org/**` with a valid PNG tile so Leaflet must reach `RASTER_READY`, `data-map-rendered="true"`, `data-markers-rendered="true"`, and `data-map-ready="true"` (no longer accepting `LOADING_RASTER`/`UNAVAILABLE` as fallback success).
   - `@map-live` test forces OpenFreeMap abort and requires real decoded `.leaflet-tile-pane img` elements with `complete && naturalWidth > 0`.
5. **SMP106 — Dedicated Map CI Release Gate**:
   - Added `test:map`, `test:map:deterministic`, and `test:map:live` scripts in `package.json`.
   - Added `map` project in `playwright.config.ts`.
   - Added `browser_map` (`Browser Map Acceptance`) job to `.github/workflows/ci-e2e.yml` and wired it into `release_gate` (`Aggregate Release Gate`), recording `steps.det_map.outcome` and `steps.live_map.outcome` honestly and uploading reports, screenshots, diagnostics JSON, and traces.

---

## 3. Shared Map Architecture Coverage Across Modules (SMP107)

All interactive map surfaces share `NTripSmartMapCanvas` (zero duplicate map engines, zero paid API keys):
- **Universal Search** (`src/pages/UniversalSearchPage.tsx`)
- **Near Me V2** (`src/pages/LocalV2Pages.tsx`)
- **Flexible Stays / Stays Near Me** (`src/pages/FlexibleStayPages.tsx` via `DemoMapProvider`)
- **Stays Search & Split View** (`src/pages/StaysPage.tsx` via `DemoMapProvider`)
- **Local Services Hubs (Coffee, Restaurants, Spa/Wellness, Tours, Mobility, Workshops, Tickets, Shopping)** (`src/pages/LocalServicesPages.tsx`)
- **Canonical Listing Detail** (`src/pages/CatalogItemDetailPage.tsx`)
- **Partner Location Picker** (`src/components/maps/PropertyLocationPicker.tsx`)

---

## 4. Local Production Build Proof (`dist/assets/`)

- `dist/assets/maplibre-gl-worker-CLgqgpg1.mjs` — `495K`
- `dist/assets/maplibre-gl-worker-DfN4MENr.js` — `186B`
- `dist/assets/maplibre-gl-J62SYMUY.css` — `70K`
- `dist/assets/maplibre-gl-CEIr2n_M.js` — `1.3M`
- `dist/assets/leaflet-DvTUgzRd.css` — `19K`
- `dist/assets/leaflet-src-BIkQP4xE.js` — `237K`
- `dist/build-meta.json` — `version: "7.0.2"`, `environment: "PUBLIC_DEMO"`

---

## 5. Verification Results (Honest Status Matrix)

### PASS (Executed & Verified in This Container)
- `npm ci --dry-run` (exit 0)
- `compile_applet` / `vite build` (PASS)
- `lint_applet` / `tsc --noEmit` (PASS)
- `npm run check:secrets` (0 hardcoded secrets)
- `npm run check:version` (`v7.0.2 | SW=ntrip-static-v702 | footer="NTrip v7.0.2"`)
- `npm run check:i18n` (1,521 keys across `vi`, `en`, `zh`, `ja`)
- `npm run check:data` (50 destinations + 2,400 listings = 2,450 records, 0 errors)
- `npm run test:run` (all 32 unit/integration suites including `src/tests/ntripV701.test.ts` and `src/tests/ntripV702.test.ts`)
- Live HTTP probes against V7.0.1 Vercel deployment, `sw.js`, worker `.mjs`, OpenFreeMap, and OSM

### NOT TESTED (Requires Real Browser Binary / CI Execution)
- Playwright Chromium browser runs: `test:smoke`, `test:e2e`, `test:mobile`, `test:map:deterministic`, `test:map:live` (Chromium binary is not installed in `/home/appuser/.cache/ms-playwright` in this container)
- Visual map screenshots (vector basemap, Leaflet fallback, mobile 390px) — generated automatically by `browser_map` CI job once pushed to GitHub Actions
- Direct comparison against `taminhnghia/NESTRA` source repository (no repo access in this container)

### BLOCKED / NOT CONFIGURED (Deferred One-Time External Setup)
- Pushing V7.0.2 to GitHub remote & updating Vercel production alias from `7.0.1` (`94a774e`) to `7.0.2`
- Independent NTrip Supabase PostgreSQL project & migrations (`0001`, `0002`, `0004`–`0007`), Auth/RBAC verification, concurrency & backup/restore drills
- PayOS Sandbox & live payments
- Resend transactional email delivery
- Sentry monitoring & alert routing
- `CRON_SECRET` background job schedule
- Legal & business-owner sign-off on `/policies` draft templates

---

## 6. Consolidated Release Verdicts

- **Software Completion Go/No-Go**: **GO (Code Complete & CI-Ready)** — all internal defects in SMP101–110 resolved and all 32 automated suites pass.
- **Public Demo Go/No-Go**: **PENDING CI RUN** — push V7.0.2 to GitHub so `browser_smoke`, `browser_desktop`, `browser_mobile`, `browser_map` (`@map-deterministic` + `@map-live` screenshots), and `deployment_verification` execute against the live V7.0.2 Vercel deployment.
- **Commercial Activation Go/No-Go**: **NO-GO** — strictly remains `PUBLIC_DEMO / COMMERCIAL_DISABLED` pending one-time external service setup (`docs/NTRIP_MASTER_SERVICE_SETUP.md` and `docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md`).
