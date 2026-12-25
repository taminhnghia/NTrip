# NTrip V6.3.0 — Smart Map 3.0 Acceptance

## 1. Architecture & Backwards Compatibility
- **Primary engine**: `maplibre-openfreemap` (MapLibre GL JS + OpenFreeMap vector tiles).
- **Fallback engine**: `leaflet-osm` (Leaflet + OpenStreetMap raster tiles) triggered when WebGL is unavailable (`isWebGLAvailable() === false`).
- **Backwards compatibility**: `MapProvider.tsx` preserved; external directions link builder uses `buildExternalDirectionsUrl`.
- **Reference repo note**: External `https://github.com/taminhnghia/NESTRA.git` could not be accessed from this environment (no public index returned); no private repo inspection is claimed.

## 2. V6.3.0 Enhancements
- **Fullscreen toggle**: Added `Maximize2` / `Minimize2` button (`Open fullscreen map`) and `Escape` key handler to `src/components/maps/NTripSmartMapCanvas.tsx` for mobile/tablet usability.
- **Offline / Tile failure recovery**: Added `Retry Map` button (`retryNonce`) on the `unavailable` fallback state.
- **Universal Search Map View**: `src/pages/UniversalSearchPage.tsx` now includes a Map View toggle backed by `NTripSmartMapCanvas` displaying filtered canonical ecosystem results.

## 3. Verification Status

| Check | Result | Notes |
| --- | --- | --- |
| Primary/fallback config (`MAP_CONFIG`) | PASS | `maplibre-openfreemap` + `leaflet-osm` |
| WebGL probe safety in Node/SSR | PASS | `isWebGLAvailable()` returns `false` without throwing |
| Haversine distance calculation | PASS | Hanoi–HCMC (~1,140 km) and Da Lat–HCMC (>200 km) |
| Coordinate & Vietnam bounds validation | PASS | Covered in `ntripV620.test.ts` |
| Geocoding cache & rate limit | PASS | `SafeGeocodingAdapter` covered in `ntripV620.test.ts` |
| Fullscreen toggle & Retry Map markup | PASS | Verified in `V630-J22-23` |
| Live WebGL / OpenFreeMap tile loading | **NOT TESTED** | Headless Chromium / Playwright binary not installed |
| Live Leaflet / OSM raster fallback | **NOT TESTED** | Requires real browser + network tile check |
| Mobile viewport touch pan/zoom QA | **NOT TESTED** | Requires real device or Playwright CI |
