# NTrip V7.1.1 — 10-Industry Booking Acceptance Matrix

Real end-to-end Playwright customer journey specification: `e2e/ntrip-v711-booking-acceptance.spec.ts`.

| # | Industry | Discovery Route | Detail Flow | Booking / History Check | Engine Verification | Chromium E2E |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Stays | `/vi/stays` | `/vi/stays/:slug` | `/vi/my-bookings` | `PASS` (unit/integration) | `NOT_RUN` (run in CI) |
| 2 | Coffee | `/vi/coffee` | `/vi/coffee/:slug` | `/vi/my-food-orders` | `PASS` (unit/integration) | `NOT_RUN` (run in CI) |
| 3 | Restaurants | `/vi/restaurants` | `/vi/restaurants/:slug` | `/vi/my-reservations` | `PASS` (unit/integration) | `NOT_RUN` (run in CI) |
| 4 | Wellness | `/vi/wellness` | `/vi/wellness/:slug` | `/vi/my-appointments` | `PASS` (unit/integration) | `NOT_RUN` (run in CI) |
| 5 | Tours | `/vi/tours` | `/vi/tours/:slug` | `/vi/my-activities` | `PASS` (unit/integration) | `NOT_RUN` (run in CI) |
| 6 | Mobility | `/vi/mobility` | `/vi/rentals/:slug` | `/vi/my-rentals` + transfer book/cancel | `PASS` (unit/integration) | `NOT_RUN` (run in CI) |
| 7 | Workshops | `/vi/workshops` | `/vi/workshops/:slug` | `/vi/my-activities` | `PASS` (unit/integration) | `NOT_RUN` (run in CI) |
| 8 | Tickets | `/vi/tickets` | `/vi/tickets/:slug` | `/vi/my-tickets` | `PASS` (unit/integration) | `NOT_RUN` (run in CI) |
| 9 | Local Retail | `/vi/local-products` | `/vi/local-products/:slug` | `/vi/service-bookings` | `PASS` (unit/integration) | `NOT_RUN` (run in CI) |
| 10 | Packages | `/vi/packages` | `/vi/packages/:slug` | `/vi/service-bookings` | `PASS` (unit/integration) | `NOT_RUN` (run in CI) |

## Negative / Edge Case Flows Included
- `B-mobility-transfer-cancel`: Books airport transfer (Demo) → verifies `CONFIRMED` → cancels → verifies `REQUESTED` refund status.
- `B-negative-invalid-rental-and-empty-cart`: Sets return timestamp before pickup timestamp → verifies `rental-quote-invalid` error state; visits `/vi/cart` and `/vi/service-checkout` empty without crashing.
- `L-vi`, `L-en`, `L-zh`, `L-ja`: Verifies localized headings/tabs across `/planner`, `/combo-builder`, `/mobility`, `/affiliate`, `/ai`, and `/directory`.
- `A-wizard`: Verifies all 9 service cards in Admin Control Center + inline Demo Reset confirmation (no `window.confirm`).

## Catalog Safety Invariant
- `50` destinations + `2,400` catalog listings = `2,450` records
- `liveCheckoutCount === 0` (zero demo records eligible for real charges)
