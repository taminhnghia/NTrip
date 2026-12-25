# NTrip V6.2.0 — Smart Map 3.0 Acceptance Report

Honest acceptance status for Smart Map 3.0 in this headless container environment (no Chromium binary / live GPU / external tile network test performed).

| Check | Status | Evidence |
| --- | --- | --- |
| Primary engine config (`maplibre-gl` + OpenFreeMap) | `PASS` | Verified by `V620-12` (`npm run test:v620`). |
| Fallback engine config (`leaflet` + OSM raster) | `PASS` | Verified by `V620-12` & dynamic import bundle build (`compile_applet`). |
| Safe WebGL detection in SSR/Node | `PASS` | Verified by `V620-12` (`isWebGLAvailable() === false` without throwing). |
| Straight-line Haversine accuracy | `PASS` | Verified by `V620-13` (Hanoi–HCMC ~1,140 km). |
| WGS-84 & Vietnam coordinate validation | `PASS` | Verified by `V620-14` (`validateLatLng`). |
| Geocoding TTL cache & >=1.1s rate-limit guard | `PASS` | Verified by `V620-15` (`SafeGeocodingAdapter`). |
| Backwards-compatible `DemoMapProvider` export | `PASS` | Verified by `V620-18` & `tsc --noEmit`. |
| External directions URL builder | `PASS` | Verified by `V620-12` (`openstreetmap.org/directions`). |
| Live MapLibre OpenFreeMap vector tile rendering in real browser | `NOT TESTED` | Requires real browser / Playwright with network access to `tiles.openfreemap.org`. |
| Live Leaflet OSM raster fallback on WebGL-disabled browser | `NOT TESTED` | Requires real browser verification. |
| Real GPS geolocation prompt flow on mobile/desktop | `NOT TESTED` | Requires real browser / device. |
| Production self-hosted tile CDN | `NOT CONFIGURED` | Default points to public OpenFreeMap / OSM; override via `VITE_MAP_*`. |
