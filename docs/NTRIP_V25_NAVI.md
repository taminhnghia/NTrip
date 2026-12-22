# NTrip V2.5.0 Navi Travel Concierge 2.0

- **Engine**: Local rule-based intent engine (`src/services/naviConciergeV25.ts`).
- **Transparency**: Clearly disclosed as `local_rule_based` in `PUBLIC_DEMO`. Does not fabricate external AI responses, live traffic, availability, or pricing.
- **Safety**: Never automatically submits bookings or payments. Users inspect cards, compare, or add items to their cart/itinerary manually.
- **Future Adapter**: `EXTERNAL_NAVI_ADAPTER` is exported as a disabled placeholder (`configured: false`).
- **Test Coverage**: Verified against 10 realistic Vietnamese natural-language queries in `src/tests/ntripV25.test.ts`.
