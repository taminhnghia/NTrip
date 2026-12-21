# SEARCH ENGINE — NTrip v1.1.0

- **Module:** `src/repositories/demoRepository.ts` (`searchPropertiesWithQuotes`)
- **Accent-Insensitive Matching:** Uses `normalizeText` / `matchesSearch` (`Đà Lạt` matches `da lat`).
- **Inventory & Combinations:** Evaluates nightly availability and runs `findRoomCombinations` to guarantee every returned stay (unless `includeUnavailable` is toggled) fits the requested guest group, child ages, and dates.
- **Budget Modes:** Filters and displays by `PER_NIGHT` (average nightly), `TOTAL_STAY` (full quote total), or `PER_PERSON` (average per traveller).
- **9 Sort Modes:** `recommended`, `suitability_desc`, `price_asc`, `price_desc`, `nightly_asc`, `rating_desc`, `reviews_desc`, `discount_desc`, `distance_asc`.
- **Flexible Dates:** `findFlexibleDateOptions` compares `±1 / ±3 / ±7` day windows with identical duration, guests, and room count.
- **Smart Alternatives:** When results are empty, suggests shifted dates, higher budget (`+35%`), relaxed amenities, or nearby same-region destinations.
- **URL Synchronization:** `src/utils/searchParams.ts` performs loop-free two-way query param sync.
