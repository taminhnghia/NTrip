# FEATURE MATRIX — NTrip v1.1.0

| Feature | Status | Notes |
| --- | --- | --- |
| Rolling 90-day nightly inventory | Implemented | Deterministic demo seed relative to current date |
| Check-in inclusive / check-out exclusive | Implemented | Back-to-back checkouts/check-ins allowed |
| 10-minute temporary room holds | Simulated (Local) | Persisted in `localStorage` with best-effort cross-tab `storage` sync |
| Hold countdown & expiry release | Implemented | Disables confirm and supports recheck & hold again |
| Idempotent booking confirm & cancel | Implemented | Uses `idempotencyKey` & `inventoryReleased` guard |
| Unified `PriceQuote` calculation | Implemented | Single engine across search, detail, checkout, and tests |
| Non-stackable promo policy | Implemented | Best single discount wins (e.g., `DALAT15`) |
| Smart multi-room selection | Implemented | Bounded DFS up to 5 valid available combos |
| Flexible dates (`±1/±3/±7`) | Implemented | Equivalent duration/guests/rooms comparisons |
| Price & availability calendar | Implemented | 2-month desktop / responsive modal, accessible labels |
| Smart Alternatives on empty search | Implemented | Shifted dates, higher budget, relaxed amenities, nearby region |
| Full URL search round-trip sync | Implemented | `src/utils/searchParams.ts`, loop-free |
| Demo Map with clustering & zoom | Simulated (Demo) | Provider-agnostic `DemoMapProvider` interface |
| Real-world map tiles & routing | Future Integration | Replace `DemoMapProvider` with live Map SDK |
| Multi-user atomic inventory locking | Future Integration | Requires backend DB transactions / NTrip Pro API |
| Real payment gateway & refunds | Future Integration | Demo mode simulates VND settlement locally |
| 4-language parity (`vi/en/zh/ja`) | Implemented | Verified by `npm run check:i18n` |
| Independent currencies (`VND/USD/CNY/JPY`) | Implemented | Display conversion only; demo settlement in VND |
| Automated integrity tests (30) | Implemented | `npm run test:run` via `tsx` + `node:assert/strict` |
