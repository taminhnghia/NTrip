# NTrip V7.0.1 — Final Map Recovery & Software Acceptance Report

- **Release**: `NTrip v7.0.1` (`SW = ntrip-static-v701`)
- **Mode**: `PUBLIC_DEMO` / `COMMERCIAL_DISABLED` (NTrip independent from NTrip Pro)
- **Scope**: SMP91–100 (Critical Map Recovery & Final Software Completion)

## 1. Architecture Comparison Note (SMP91)

Direct access to the `taminhnghia/NESTRA` repository is **not available** in this container environment. This release therefore compares NTrip's actual inspected source against the architectural requirements supplied in SMP91–100 rather than claiming a direct line-by-line NESTRA repository diff.

| Area | NTrip V7.0.0 (Before) | NTrip V7.0.1 (After) |
| --- | --- | --- |
| MapLibre GL v6 Worker | Implicit / unconfigured worker URL (stalls in production Vite/Vercel bundles) | Explicit lazy import `maplibre-gl/dist/maplibre-gl-worker.mjs?url` + `setWorkerUrl()` & `config.WORKER_URL` guard |
| `.mjs` Worker Hosting (`vercel.json`) | No explicit `.mjs` MIME header or rewrite exclusion | `.mjs` excluded from SPA rewrite; `/assets/:path*.mjs` served with `Content-Type: application/javascript; charset=utf-8` |
| Readiness Honesty (`data-map-ready`) | `engine !== 'initializing'` (falsely reported `true` when `unavailable`) | Strictly `true` only when `lifecycle === 'VECTOR_READY' \|\| lifecycle === 'RASTER_READY'` |
| Provider Lifecycle | 4 coarse states (`initializing`, `maplibre`, `leaflet`, `unavailable`) | 9 deterministic states: `INITIALIZING`, `LOADING_VECTOR`, `VECTOR_READY`, `SWITCHING_PROVIDER`, `LOADING_RASTER`, `RASTER_READY`, `DEGRADED`, `UNAVAILABLE`, `RETRYING` |
| Async / StrictMode Safety | No generation token or single-flight fallback guard | `initGenRef` generation token + `fallbackStartedRef` single-flight guard + full timer/observer/canvas teardown |
| WebGL Recovery | Checked only at startup (`isWebGLAvailable()`) | Startup check + runtime `webglcontextlost` listener triggering clean Leaflet raster fallback |
| MapLibre v6 Cluster Click | Broken removed callback API `getClusterExpansionZoom(id, cb)` | Promise-based `Promise.resolve(src.getClusterExpansionZoom(clusterId)).then(...)` |
| Leaflet Fallback Readiness | Marked ready synchronously on `L.map()` before tiles loaded | Monitors `loading`, `tileload`, `tileerror`; transitions to `RASTER_READY` only after real `tileload` (or `DEGRADED`/`UNAVAILABLE`) |
| Radius Overlay & Center Sync | Radius circle only in Leaflet; no live `center`/`zoom` prop sync | GeoJSON geodesic circle (`ntrip-radius`) in MapLibre + `L.circle` in Leaflet; live `center`/`zoom` sync without re-init |
| Container Sizing | Relied solely on caller height class | Explicit `min-h-[260px]` outer / `min-h-[240px]` inner + `ResizeObserver` + delayed `120ms`/`350ms`/`380ms` resize & `invalidateSize()` |
| Diagnostics | None | Dev-only toggle panel (`import.meta.env.DEV`) stripped from production builds |
| Geolocation Timeout | `MapProvider.tsx` omitted timeout/maximumAge | Added `{ timeout: 8000, maximumAge: 60000 }` |

## 2. Confirmed Root Causes Resolved

1. **Missing explicit MapLibre v6 worker URL** (`maplibre-gl@6.23.1` ships self-contained ES module `dist/maplibre-gl-worker.mjs`).
2. **Broken `data-map-ready` logic** falsely reporting ready on `unavailable`.
3. **Removed MapLibre v6 callback signature** in `getClusterExpansionZoom`.
4. **Premature Leaflet ready state** without tile event tracking or delayed `invalidateSize()`.
5. **Missing generation token, single-flight fallback, `webglcontextlost` handler, MapLibre radius overlay, and live `center`/`zoom` sync**.
6. **Missing explicit `.mjs` JS MIME header & rewrite exclusion** in `vercel.json`.

## 3. Production Build Asset Proof (`dist/assets/`)

Verified directly from `vite build` output:

- `dist/assets/maplibre-gl-worker-CLgqgpg1.mjs` — `495K`
- `dist/assets/maplibre-gl-worker-DfN4MENr.js` — `186B`
- `dist/assets/maplibre-gl-J62SYMUY.css` — `70K`
- `dist/assets/maplibre-gl-CEIr2n_M.js` — `1.3M`
- `dist/assets/leaflet-DvTUgzRd.css` — `19K`
- `dist/assets/leaflet-src-BIkQP4xE.js` — `237K`
- `dist/assets/index-D50d1H78.css` — `102K`
- `dist/build-meta.json` — `136B`

## 4. Files Changed in V7.0.1

- `src/components/maps/NTripSmartMapCanvas.tsx`
- `src/components/maps/MapProvider.tsx`
- `src/vite-env.d.ts`
- `vercel.json`
- `package.json` & `package-lock.json`
- `public/sw.js`
- `src/config/releaseMeta.ts`
- `src/config/readinessMatrix.ts`
- `e2e/ntrip-map-acceptance.spec.ts`
- `src/tests/ntripV701.test.ts`
- `docs/NTRIP_V701_FINAL_ACCEPTANCE.md`

## 5. Verification Status (Honest Separation)

### PASS (Executed & Verified Locally)
- `npm ci --dry-run` (exit 0)
- `compile_applet` / `vite build` (PASS, worker `.mjs` and CSS bundles emitted)
- `lint_applet` / `tsc --noEmit` (PASS)
- `npm run check:secrets` (0 findings)
- `npm run check:version` (`v7.0.1 | SW=ntrip-static-v701 | footer="NTrip v7.0.1"`)
- `npm run check:i18n` (1,521 keys across `vi`, `en`, `zh`, `ja`)
- `npm run check:data` (50 destinations + 2,400 catalog listings = 2,450 records, 0 errors)
- `npm run test:run` (31 unit/integration suites including `src/tests/ntripV701.test.ts`)

### NOT TESTED (Requires Real Browser / Remote Environment)
- Live Playwright Chromium execution of `e2e/ntrip-map-acceptance.spec.ts` and `e2e/ntrip-v21.smoke.spec.ts` (Chromium binary unavailable in this container)
- Live OpenFreeMap vector tile & OpenStreetMap raster tile network rendering in real desktop/mobile browsers
- Remote GitHub Actions CI & Vercel production deploy verification (`build-meta.json` & live `/assets/maplibre-gl-worker-*.mjs` response headers)
- Direct source comparison against `taminhnghia/NESTRA` repository

### BLOCKED / NOT CONFIGURED (Deferred One-Time External Setup)
- Supabase PostgreSQL project & migrations, Supabase Auth/RBAC live verification
- PayOS sandbox & live payment gateway
- Resend transactional email delivery
- Sentry monitoring & external alerts
- Protected cron secret & real background job scheduling
- Business-owner legal sign-off on commercial policies

## 6. Release Verdicts

- **Demo / Software Complete & Map Runtime Recovery**: **GO (Code & Build Ready)** — requires live browser verification after push to Vercel/CI.
- **Commercial Production / Live Payments**: **NO-GO** — remains strictly `PUBLIC_DEMO / COMMERCIAL_DISABLED` until external credentials, DB migration/load drills, live browser map acceptance, and legal sign-off are completed.

For the consolidated one-time external service setup steps, see `docs/NTRIP_MASTER_SERVICE_SETUP.md` and `docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md`.
