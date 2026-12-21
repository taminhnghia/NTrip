# ARCHITECTURE — NTrip v1.1.0

- **Frontend Stack:** React 19, Vite 8, TypeScript, Tailwind CSS v4, Zustand v5 (`persist`), React Router v7, Zod, date-fns, Lucide React.
- **Data Flow (Authoritative Services):**
  1. `src/data/propertiesSeed.ts` + `src/data/destinations.ts` + `src/data/contentData.ts` provide deterministic seed data.
  2. `src/services/availabilityService.ts` generates rolling 90-day base inventory and overlays persisted `holds` and `bookings` dynamically (no double counting).
  3. `src/services/pricingService.ts` calculates authoritative `PriceQuote` objects (no silent fallbacks).
  4. `src/services/roomCombinationService.ts` computes up to 5 valid available multi-room allocations.
  5. `src/repositories/demoRepository.ts` orchestrates search filtering, `budgetMode` comparisons, sorting, Smart Alternatives, and flexible date windows.
  6. `src/stores/useNTripStore.ts` (`ntrip-demo-store-v2`) manages persisted state, hold lifecycle, atomic booking confirmation, idempotent cancellation, v1→v2 migration, and cross-tab `storage` event sync.
- **Routing & Code Splitting:** `HomePage` loads eagerly; secondary routes use `React.lazy` + `Suspense` (`PageSkeleton`).
- **URL Synchronization:** `src/utils/searchParams.ts` performs loop-free two-way serialization between `SearchState` and URL query parameters.
- **Map Abstraction:** `DemoMapProvider` (`src/components/maps/MapProvider.tsx`) isolates map projection/clustering so production can swap in a live map SDK.
