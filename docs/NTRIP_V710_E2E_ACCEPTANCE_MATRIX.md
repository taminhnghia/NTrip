# NTrip V7.1.0 — E2E Acceptance Matrix

Explicit status taxonomy: **`PASS`** (verified by automated check/live probe), **`FAIL`** (defective), **`NOT_RUN`** (requires external GitHub CI / Chromium / live service not available in this container).

## 1. Ten Business Industries

| # | Industry | Route | Engine Verified (`src/services/`) | Automated Unit/Integration | Chromium E2E (`e2e/ntrip-v710-industries.spec.ts`) |
| --- | --- | --- | --- | --- | --- |
| 1 | Stays | `/stays` | `flexibleStayEngine.ts`, `availabilityService.ts` | `PASS` | `NOT_RUN` (awaiting CI Chromium) |
| 2 | Coffee | `/coffee` | `localServicesEngine.ts` | `PASS` | `NOT_RUN` (awaiting CI Chromium) |
| 3 | Restaurants | `/restaurants` | `localServicesEngine.ts` | `PASS` | `NOT_RUN` (awaiting CI Chromium) |
| 4 | Wellness / Spa | `/wellness` | `localServicesEngine.ts` | `PASS` | `NOT_RUN` (awaiting CI Chromium) |
| 5 | Tours | `/tours` | `tourAvailabilityService.ts` | `PASS` | `NOT_RUN` (awaiting CI Chromium) |
| 6 | Mobility | `/mobility` | `mobilityEngine.ts`, `vehicleAvailabilityService.ts` | `PASS` | `NOT_RUN` (awaiting CI Chromium) |
| 7 | Workshops | `/workshops` | `localServicesEngine.ts` | `PASS` | `NOT_RUN` (awaiting CI Chromium) |
| 8 | Tickets | `/tickets` | `ticketTransferService.ts` | `PASS` | `NOT_RUN` (awaiting CI Chromium) |
| 9 | Local Retail | `/local-products` | `canonicalCatalogService.ts` | `PASS` | `NOT_RUN` (awaiting CI Chromium) |
| 10 | Packages | `/packages` | `comboAndGroupEngine.ts` | `PASS` | `NOT_RUN` (awaiting CI Chromium) |

## 2. Four-Language Coverage (`vi`, `en`, `zh`, `ja`)

| Area | Dictionary Parity (`check:i18n`) | Code Wiring Verified | Chromium E2E |
| --- | --- | --- | --- |
| Home quick-services, NearMeV2, LocalHub, Search (V7.0.4) | `PASS` | `PASS` | `NOT_RUN` |
| LocalServicesPages, TodayPage, PassPage, PlannerPage (V7.1.0) | `PASS` | `PASS` | `NOT_RUN` |
| CatalogItemDetailPage (`COPY` vi/en/zh/ja) | `PASS` | `PASS` | `NOT_RUN` |
| Secondary demo pages (`MobilityV2`, `GrowthV2`, `HubPages`, `CommerceV2`, `NaviAI`) | `PASS` (keys) | **Partial** — residual Vietnamese demo copy listed in Blockers | `NOT_RUN` |

## 3. Smart Map 3.0 & Geospatial

| Check | Status | Notes |
| --- | --- | --- |
| `NTripSmartMapCanvas.tsx` capabilities (`cluster`, `ResizeObserver`, `fullscreen`, `radiusKm`, `onBoundsChange`, `moveend`) | `PASS` | Unmodified verified engine |
| `MapProvider.tsx` OpenFreeMap vector + Leaflet OSM fallback | `PASS` | Zero paid key required |
| Existing E2E tests `D1–D8, L1, L2` intact (`e2e/ntrip-map-acceptance.spec.ts`) | `PASS` | Verified in `ntripV704` & `ntripV710` |
| Live Chromium re-run of map acceptance suite on V7.1.0 | `NOT_RUN` | Prior CI `51789645447` passed 13/13 on V7.0.3 |

## 4. Roles, Security & APIs

| Check | Status | Notes |
| --- | --- | --- |
| Live Vercel `/api/v5/health` & `/api/v6/control-center` HTTP `200` | `PASS` | Verified live on V7.0.4 `c8e57c8` |
| Unauthenticated / disabled endpoint fail-closed (`400`/`401`/`405`/`503`) | `PASS` | Verified live on V7.0.4 `c8e57c8` & locally in `ntripV710.test.ts` |
| Secret scan (`npm run check:secrets`) | `PASS` | 0 hardcoded credentials |
| Live Supabase PostgreSQL concurrency & RLS tests | `NOT_RUN` | `NOT_CONFIGURED` |
| Live PayOS Sandbox HMAC / replay / refund settlement | `NOT_RUN` | `NOT_CONFIGURED` |
| Live 8-role Supabase Auth RBAC verification | `NOT_RUN` | `NOT_CONFIGURED` |
