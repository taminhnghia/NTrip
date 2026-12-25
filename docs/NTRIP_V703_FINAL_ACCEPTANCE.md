# NTrip V7.0.3 — Final Defect Closure & Software Acceptance Report

- **Release**: `NTrip v7.0.3` (`SW = ntrip-static-v703`)
- **Mode**: `PUBLIC_DEMO` / `COMMERCIAL_DISABLED` (NTrip independent from NTrip Pro)
- **Verified Prior Deployment**: `https://ntrip-virid.vercel.app/` (`version: "7.0.2"`, `commit: "5fae4fb"`, `environment: "PUBLIC_DEMO"`, `builtAt: "2026-12-25T12:09:48.961Z"`)
- **Verified Prior CI #23 Baseline** (`run 51782799065`, owner-reported): `D2`, `D3`, `D4`, `D5`, `D6`, `D8`, `L1` (live OpenFreeMap vector worker), and `L2` (live OSM raster fallback) **PASS**; only `D1` and `D7` failed.

> **Environment honesty note**: Direct download of GitHub Actions zip artifacts (`artifacts/17847886517`) and Playwright Chromium execution are unavailable in this container. Both `D1` and `D7` root causes were confirmed directly from the exact source lines cited in the CI failure output.

---

## 1. Confirmed Root Causes & Actual Fixes

### D1 — `/vi/stays` (`e2e/ntrip-map-acceptance.spec.ts:108`, `[data-testid="ntrip-smart-map"]`)
- **Confirmed Root Cause**: On `waitUntil: 'domcontentloaded'`, React had not yet mounted `StaysPage`. Calling `await mapToggle.isVisible()` returned `false` **immediately** (0ms non-waiting check), skipping the click on the map view toggle so the page stayed in `'grid'` mode and never mounted `[data-testid="ntrip-smart-map"]`. In addition, the Stays map toggle was icon-only with no dedicated `data-testid` or `aria-pressed` state.
- **Actual Fix**:
  - `src/pages/StaysPage.tsx`: Added `data-testid="stays-view-{mode}-btn"`, `aria-pressed={search.viewMode === mode}`, and a compact visible `'Bản đồ'` / `'Map'` label on the map toggle button for clear discovery on desktop and mobile.
  - `e2e/ntrip-map-acceptance.spec.ts`: Waits deterministically for `[data-testid="stays-view-map-btn"]` to be visible before clicking, verifies `aria-pressed="true"`, asserts `RASTER_READY`, `data-map-rendered="true"`, `data-markers-rendered="true"`, `data-map-ready="true"`, `data-marker-count > 0`, and attaches diagnostics JSON + screenshot (`d1-stays-map.png`).

### D7 — `/vi/near-me` (`e2e/ntrip-map-acceptance.spec.ts:291`, `[data-testid="near-me-geo-notice"]`)
- **Confirmed Root Cause (Two Bugs)**:
  1. `[data-testid="near-me-geo-notice"]` intentionally renders only for `'denied' | 'timeout' | 'unavailable'` — NOT for `'granted'`. The looped test failed on its very first iteration (`granted`) waiting for an error banner during a successful GPS lookup.
  2. Calling `page.addInitScript(s.setup)` inside a `for` loop on the same `page` stacked conflicting geolocation mocks across iterations.
- **Actual Fix**:
  - `src/pages/LocalV2Pages.tsx`: Added `data-user-coords`, `data-radius-km`, and a dedicated emerald confirmation banner (`data-testid="near-me-geo-granted"`) displaying coordinates and active straight-line radius when GPS succeeds — keeping `data-testid="near-me-geo-notice"` strictly for `denied | timeout | unavailable`.
  - `e2e/ntrip-map-acceptance.spec.ts`: Split `D7` into 4 completely isolated tests (`D7a` granted, `D7b` denied, `D7c` timeout, `D7d` unavailable), each running in its own fresh Playwright page with zero stacked `addInitScript` calls. `D7a` asserts `data-geo-state="granted"`, coordinates, confirmation banner, zero error notice (`toHaveCount(0)`), and visible results/empty state; `D7b`/`D7c`/`D7d` assert localized fallback notice and manual destination switching (`phu-quoc`, `da-nang`, `ha-noi`).

### Preserved Map Engine (SMP113)
- `src/components/maps/NTripSmartMapCanvas.tsx` and `src/components/maps/MapProvider.tsx` were intentionally left **100% untouched** to preserve the CI #23 verified `D2`, `D3`, `D4`, `D5`, `D6`, `D8`, `L1`, and `L2` behaviors.

---

## 2. Files Changed in V7.0.3

- `src/pages/StaysPage.tsx`
- `src/pages/LocalV2Pages.tsx`
- `e2e/ntrip-map-acceptance.spec.ts`
- `package.json` & `package-lock.json`
- `public/sw.js`
- `src/config/releaseMeta.ts`
- `src/config/readinessMatrix.ts`
- `docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md`
- `src/tests/ntripV703.test.ts`
- `docs/NTRIP_V703_FINAL_ACCEPTANCE.md`

---

## 3. Verification Matrix (Honest Status)

### PASS (Executed Locally in This Container)
- `npm ci --dry-run` (exit 0)
- `compile_applet` / `vite build` (PASS)
- `lint_applet` / `tsc --noEmit` (PASS)
- `npm run check:secrets` (0 hardcoded credentials)
- `npm run check:version` (`v7.0.3 | SW=ntrip-static-v703 | footer="NTrip v7.0.3"`)
- `npm run check:i18n` (1,521 keys across `vi`, `en`, `zh`, `ja`)
- `npm run check:data` (50 destinations + 2,400 catalog listings = 2,450 records, 0 errors)
- `npm run test:run` (33 unit/integration suites including `src/tests/ntripV703.test.ts`)
- Live HTTP probe: `https://ntrip-virid.vercel.app/build-meta.json` (`version: "7.0.2"`, `commit: "5fae4fb"`, `environment: "PUBLIC_DEMO"`)

### PASS (Prior CI #23 Baseline — Owner-Reported, Untouched Code Paths)
- `D2` WebGL failure & Leaflet fallback
- `D3` OpenFreeMap failure & raster fallback
- `D4` Total provider outage & retry
- `D5` Fullscreen toggle & Escape exit
- `D6` Destination changes
- `D8` Responsive viewports (`320`, `390`, `768`, `1440`)
- `L1` Live OpenFreeMap vector worker & rendering
- `L2` Live OpenStreetMap raster fallback & rendering

### NOT TESTED / PENDING CI RE-RUN
- Re-running `D1` and `D7a–D7d` in Playwright Chromium CI after pushing V7.0.3
- Full V7.0.3 GitHub Actions Aggregate Release Gate & Vercel `build-meta.json` update from `7.0.2` (`5fae4fb`) to `7.0.3`
- Direct download/inspection of CI #23 GitHub Actions zip artifact screenshots

### BLOCKED / NOT CONFIGURED (Deferred One-Time External Setup)
- Independent NTrip Supabase PostgreSQL & Auth/RBAC live verification
- PayOS sandbox & live payments
- Resend transactional email
- Sentry monitoring & alerts
- `CRON_SECRET` background jobs
- Legal sign-off on `/policies` draft templates

---

## 4. Final Go / No-Go Verdicts

- **Software Completion Go/No-Go**: **GO (Code Complete — Pending CI Re-Run for D1 & D7a–D7d)** — both confirmed internal E2E/UX root causes are fixed and all 33 automated suites pass locally.
- **Public Demo Go/No-Go**: **PENDING V7.0.3 CI** — push V7.0.3 to GitHub so `browser_map` (`D1`, `D2–D6`, `D7a–D7d`, `D8`), `browser_map_live`, and `deployment_verification` confirm `NTrip v7.0.3` green.
- **Commercial Activation Go/No-Go**: **NO-GO** — remains strictly `PUBLIC_DEMO / COMMERCIAL_DISABLED` pending one-time external service setup (`docs/NTRIP_MASTER_SERVICE_SETUP.md` and `docs/NTRIP_FINAL_ACTIVATION_CHECKLIST.md`).
