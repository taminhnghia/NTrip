# NTrip V6.2.0 — Final Release Report

- **Release Candidate**: `NTrip v6.2.0` (`SW = ntrip-static-v620`)
- **Environment Mode**: `PUBLIC_DEMO` / `COMMERCIAL_DISABLED` (all 9 `ENABLE_REAL_* === false`)
- **Platform Independence**: NTrip remains independent from NTrip Pro.
- **Commercial Launch Recommendation**: **NO-GO for commercial traffic** (external gates open). **GO for PUBLIC_DEMO release candidate** after remote CI/Playwright push and Vercel deployment verification.

## Delivered in V6.2.0
1. **Universal Business Rule Registry** (`src/config/businessRuleRegistry.ts`): 6-layer inheritance, integer VND pricing units, frozen order snapshots, and single-use ticket redemption guard.
2. **Hardened Local Multi-Service Engines** (`src/services/localServicesEngine.ts`): Stable option ID pricing & validation for coffee, opening-hours/midnight-wrap & deposit split for dining, staff + room + equipment midnight-safe collision guard for spa, and active-HOLD seat counting for workshops.
3. **Upgraded Industry Storefronts** (`src/pages/LocalServicesPages.tsx`, `src/components/marketplace/MediaGalleryLightbox.tsx`): Multi-image gallery + lightbox, live engine widgets on detail pages, zero hardcoded 4%/3% markups, out-of-stock guard disabling checkout on retail items, and List/Map toggle on venue directories.
4. **Smart Map 3.0** (`src/config/mapConfig.ts`, `src/components/maps/NTripSmartMapCanvas.tsx`, `src/components/maps/MapProvider.tsx`, `src/components/maps/PropertyLocationPicker.tsx`, `src/services/geocodingAdapter.ts`): Lazy-loaded MapLibre GL JS + OpenFreeMap primary + Leaflet + OSM raster fallback, straight-line radius filter, external directions links, manual coordinate picker, and cached rate-limited geocoding adapter.
5. **Deterministic Master Data & Quality Validator** (`src/data/ecosystemGeneratorV62.ts`, `scripts/validate-data-quality.ts`): 50 destinations and 2,450 validated demo records with honest illustrative-media disclosures.
6. **Version Sync & Executable Tests**: Bumped to `6.2.0` (`ntrip-static-v620`); added `src/tests/ntripV620.test.ts` (18/18 PASS); all 26 unit/integration suites PASS.
