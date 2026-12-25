# NTrip V6.2.0 — Smart Map 3.0 Architecture

## Reference Repo Disclosure
The prompt referenced `https://github.com/taminhnghia/NESTRA.git` / `https://nestra.asia/` for map architecture patterns. Public web search returned no indexed source files for that repository (private or unindexed), so **no private NESTRA files were accessed or copied**. Instead, NTrip implements the requested OpenFreeMap + MapLibre GL JS primary and Leaflet + OpenStreetMap raster fallback architecture cleanly using NTrip's own TypeScript conventions.

## Architecture Overview
- **Config (`src/config/mapConfig.ts`)**:
  - Primary engine: `maplibre-gl` + OpenFreeMap vector styles (`liberty` standard with 3D tilt toggle, `bright`, `positron` minimal).
  - Fallback engine: `leaflet` + OpenStreetMap raster tiles (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`).
  - Environment overrides for production self-hosting: `VITE_MAP_STYLE_LIBERTY_URL`, `VITE_MAP_STYLE_BRIGHT_URL`, `VITE_MAP_STYLE_POSITRON_URL`, `VITE_MAP_OSM_TILE_URL`.
  - Straight-line Haversine distance helper (`computeStraightLineDistanceKm`), radius options `[0.5, 1, 2, 5, 10, 20]` km, explicitly labeled as straight-line (never fabricated road distance/ETA).
  - Safe WebGL probe (`isWebGLAvailable()`) returning `false` in SSR/headless environments.
- **Canvas (`src/components/maps/NTripSmartMapCanvas.tsx`)**:
  - Lazy-loads `maplibre-gl` and `leaflet` via dynamic `import()` so initial JS bundles stay lean.
  - GeoJSON clustering (`clusterRadiusPx: 50`, `clusterMaxZoom: 13`), zoom/reset/geolocation controls, style switcher, 3D tilt toggle, `Search this area`, `ResizeObserver` invalidation, load timeout (`6500ms`), and automatic fallback to Leaflet raster tiles or explicit offline state.
- **Backwards-Compatible Wrapper (`src/components/maps/MapProvider.tsx`)**:
  - Preserves `export function DemoMapProvider` and `MapProviderProps` so `StaysPage` and existing imports continue working seamlessly.
  - Adds straight-line radius dropdown, geolocation permission-denied messaging, selected item preview card, and external directions link (`openstreetmap.org/directions`).
- **Partner Location Picker (`src/components/maps/PropertyLocationPicker.tsx`)**:
  - Supports map-click pinning and manual WGS-84 lat/lng input with explicit Vietnam bounds sanity check.
- **Geocoding Adapter (`src/services/geocodingAdapter.ts`)**:
  - Enforces TTL caching (15 min default) and >=1.1s client rate limit between uncached queries. Explicitly forbids unrestricted public Nominatim autocomplete/bulk scraping.

## Production Self-Hosting Note
Before high-traffic commercial launch, configure self-hosted vector/raster tile endpoints (e.g., OpenMapTiles/PMTiles behind CDN) via `VITE_MAP_*` environment variables to avoid relying on public free tile rate limits.
