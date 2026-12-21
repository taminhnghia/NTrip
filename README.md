# NTrip v1.2.0

Smart short-term travel discovery and booking web application. **See it. Love it. Go.**

## Quick Start
- Runs immediately in **DEMO** mode without paid API keys or external database credentials.
- `npm install` / `npm ci` — clean dependency install (no `--force` or `--legacy-peer-deps` required).
- `npm run dev` — start local Vite dev server on port 3000.
- `npm run lint` — TypeScript check (`tsc --noEmit`).
- `npm run test:run` — run all 52 automated booking integrity & v1.2.0 regression tests.
- `npm run check:i18n` — verify 630 translation keys, zero empty values, and `{placeholder}` parity across `vi`, `en`, `zh`, and `ja`.
- `npm run build` — production Vite build.

## Key Capabilities (v1.2.0)
- **Strict Booking Integrity**: Hold-required confirmation, exact validation of dates/allocations/guest counts/child ages/identity/idempotency key, quote expiration and recalculation checks, and conflict rejection.
- **Unified Voucher Engine**: Single authoritative `evaluateVoucher` function shared by pricing and checkout; never displays success when actual discount is `0`.
- **Personalized Discovery**: Optional 6-step **Travel DNA** onboarding (`/:locale/travel-dna`) and deterministic 0–100 **Recommendation Engine** grounded strictly in real property attributes and availability.
- **Curated Collections**: 15 dynamically filtered collections (`/:locale/collections`, `/:locale/collections/:slug`).
- **Upgraded Property Detail**: Multi-image lightbox with keyboard navigation/counter/thumbnails/video preview tab, sticky 8-section anchor nav, **Know Before You Book** structured restrictions (also surfaced before payment), and 7-category structured reviews with honest source tags and simulated translation toggle.
- **Wishlist Collections**: 5 default collections plus custom create/rename/delete (with inline confirm), move between collections, personal notes, destination filter, sorting, compare, and add to itinerary.
- **Master Data**: 30 destinations, 105 distinct properties, 315 room types, 15 curated collections, 30 destination guides with 2/3/5-day itineraries.
- **4 Languages & 4 Currencies**: `vi`, `en`, `zh`, `ja` (630 parity-verified keys) with independent `VND`, `USD`, `CNY`, `JPY` display conversion.

## Documentation
- `CHANGELOG.md`, `FEATURE_MATRIX.md`, `ARCHITECTURE.md`, `DATA_MODEL.md`
- `BOOKING_ENGINE.md`, `PRICING_RULES.md`, `TESTING.md`, `KNOWN_LIMITATIONS.md`
- `PRODUCTION_CHECKLIST.md`, `DESIGN_SYSTEM.md`, `PERSONALIZATION_ENGINE.md`
- `COLLECTIONS_GUIDE.md`, `MEDIA_ASSET_GUIDE.md`
