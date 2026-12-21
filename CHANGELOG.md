# CHANGELOG — NTrip

## v1.1.0 (2026-12-20)
### Added
- Centralized availability engine (`src/services/availabilityService.ts`) with rolling 90-day deterministic inventory, check-in inclusive / check-out exclusive semantics, occupancy policy checks, minimum/maximum stay enforcement, maintenance/closed date handling, alternative date suggestions, and cancellation refund previews.
- 10-minute temporary inventory hold lifecycle with local persistence, countdown banner, expiration release, recheck recovery, and best-effort same-browser cross-tab sync (`storage` event).
- Idempotent booking confirmation (`idempotencyKey`) converting holds atomically (`ACTIVE` -> `CONVERTED`) to prevent double counting, and idempotent cancellation (`inventoryReleased`) releasing inventory exactly once while keeping `priceSnapshot` immutable.
- Unified authoritative pricing engine (`calculatePriceQuote`) supporting weekend/seasonal/special rates, child-age-aware extra charges, extra beds, cleaning & service fees, non-stackable best-discount promo policy, optional loyalty discount, separate refundable security deposit, and integer VND rounding.
- Smart multi-room combination optimizer (`src/services/roomCombinationService.ts`, bounded DFS, up to 5 valid available combos labeled `lowest_price`, `best_value`, `fewest_rooms`, `most_spacious`, `recommended_family`).
- Complete URL search synchronization (`src/utils/searchParams.ts`) with multi-value parameters, `budgetMode`, `flexDays`, ratings, bedrooms, bathrooms, distance, view mode, sort mode, and pagination.
- New UI components: `PriceCalendar`, `FlexibleDateBar`, and provider-agnostic `DemoMapProvider` with clustering, zoom, search-this-area, selected preview card, and user-initiated geolocation.
- Enhanced `StaysPage` (budget modes, flexible dates, all 9 sorts, Smart Alternatives), `PropertyDetailPage` (smart combos, manual qty steppers, calendar, strict `roomId` validation), `CheckoutPage` (zero silent fallbacks, hold countdown, loyalty toggle, immutable snapshot), and `AccountPages` (cancellation preview modal, timeline, upgraded Compare view).
- 30 automated business-logic tests (`src/tests/bookingIntegrity.test.ts`) and 4-language parity verification script (`src/tests/checkI18n.ts`).

### Fixed
1. Search now validates nightly inventory across the entire date range.
2. Removed silent `PROPERTIES[0]` fallback in `CheckoutPage`.
3. Removed silent `roomTypes[0]` fallback for invalid `roomId` parameters.
4. Invalid/empty/reversed date ranges no longer produce a 1-night price.
5. Search cards now render actual `PriceQuote` totals consistent with checkout.
6. Booking creation and cancellation now manage inventory holds/adjustments without double counting.
7. Search URL synchronization now round-trips all filters, arrays, sort, and view mode without loops.
8. Booking confirmation enforces active hold, live availability, occupancy, and Zod guest validation.
9. Fixed recursion guard (`skipSuggestions`) inside `checkAvailability` when called from `findAlternativeAvailableDates`.
10. Added missing `lake_view`, `city_view`, `family_friendly`, `workation_friendly` i18n keys across `vi`, `en`, `zh`, `ja`.

## v1.0.0
- Initial React + Vite + TypeScript + Tailwind CSS + Zustand + React Router NTrip Demo application with 50 seeded properties, Navi AI local assistant, Reels preview, Trip Planner, Partner onboarding, 4 languages, and 4 independent currencies.
