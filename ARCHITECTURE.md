# ARCHITECTURE — NTrip v1.2.0

## High-Level Layers
- **Routing (`src/App.tsx`)**: React Router with locale prefix (`/:locale/...`), lazy-loaded page chunks (`TravelDNAPage`, `CollectionsPages`, `DestinationPages`, `StaysPage`, `PropertyDetailPage`, `CheckoutPage`, `AccountPages`, `HubPages`, `NaviAIPage`, `PlannerPage`, `ReelsPage`, `PartnerPage`).
- **State & Persistence (`src/stores/useNTripStore.ts`)**: Zustand store persisted to `localStorage` (`ntrip-demo-store-v2`, schema version `3` with safe migration preserving `wishlistIds` and bookings) plus same-browser cross-tab `storage` sync.
- **Domain Services (`src/services/`)**:
  - `availabilityService.ts`: 90-day rolling inventory, hold lifecycle, occupancy checks, min/max stay rules, cancellation preview.
  - `pricingService.ts`: Authoritative `calculatePriceQuote`, `evaluateVoucher`, `isPriceQuoteExpired`, `QUOTE_TTL_MS`.
  - `roomCombinationService.ts`: Bounded multi-room allocation optimizer.
  - `recommendationService.ts`: Deterministic 0–100 recommendation scorer grounded in real inventory & Travel DNA.
- **Configuration (`src/config/`)**: `homepageConfig.ts` (20 sections), `designTokens.ts`, `media.ts`, `appConfig.ts`.
- **Master Data (`src/data/`)**:
  - `destinations.ts`: 30 destinations across North, Central, Highlands, South.
  - `propertiesSeed.ts`: 105 distinct properties × 3 room types = 315 rooms, with `knowBeforeYouBook` and 7-category `reviews`.
  - `collectionsData.ts`: 15 curated collections dynamically computed via attribute predicates.
  - `destinationGuides.ts`: 30 destination guides with 2/3/5-day itineraries.
  - `contentData.ts`: Deals/vouchers, reels previews, experiences, travel guides, FAQs.
- **Localization (`src/locales/`)**: `vi.ts`, `en.ts`, `zh.ts`, `ja.ts` (630 parity-verified keys).
