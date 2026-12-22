# NTrip V4.0.0 — Unified Catalog & Resource Architecture

- Single authoritative catalog: `src/services/v40CatalogService.ts` (`buildInitialUnifiedCatalog()` + `buildAuthoritativeInterval()`).
- Stored live inside `useNTripV35Store.unifiedCatalog`, shared across Discover 2.0 (`/discover`), Booking Studio (`/multi-service`), Smart Combos, Navi 4.0, Partner Portal (`/partner`), and Customer Experience Center (`/center`).
- Separates `activityDurationMinutes`, `resourceOccupancyMinutes`, `prepMinutes`, `cleanupMinutes`, and `blocksGuest`.
- Partner Portal (`registerDemoPartner` & `updateResourceCapacity`) immediately publishes new services/resources and enforces live capacity/active status during checkout.
