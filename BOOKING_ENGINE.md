# BOOKING ENGINE — NTrip v1.1.0

1. **Selection:** On `PropertyDetailPage`, users pick a Smart Room Combination or adjust room quantities manually. Invalid `roomId` query params show an error without silent fallback.
2. **Hold Creation:** Clicking Reserve calls `createHold(...)` which validates availability, reuses matching active holds to avoid duplicates, and locks stock for 10 minutes (`ACTIVE`).
3. **Checkout Integrity:** `CheckoutPage` removes all silent `PROPERTIES[0]`/`roomTypes[0]` fallbacks. If the draft is missing/invalid, it shows a localized error card. Active hold countdown runs every second; expired holds disable confirmation and provide a Recheck & Hold Again button.
4. **Idempotent Confirmation:** `confirmBookingFromHold(booking)` deduplicates by `idempotencyKey`, validates hold freshness and live availability (excluding the user's own hold), atomically marks the hold `CONVERTED`, records `RESERVE` adjustments, inserts the booking with immutable `priceSnapshot`, and clears `checkoutDraft`.
5. **Cancellation & Refund Preview:** `buildCancellationPreview(booking)` calculates fee/refund from `priceSnapshot` and `cancellationDeadlineIso`. `cancelBooking(id)` checks `inventoryReleased` so inventory is restored exactly once, appends a `CANCELLED` timeline event, and keeps `priceSnapshot` unchanged.
