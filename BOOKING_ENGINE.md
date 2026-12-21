# BOOKING ENGINE — NTrip v1.2.0

## Strict Confirmation Contract (`useNTripStore.confirmBookingFromHold`)
Every normal checkout confirmation MUST satisfy all of the following gates in order:

1. **Idempotency Check**:
   - Exact retry matching `bookingPayloadSignature` (property, dates, adults, children, sorted child ages, normalized allocations, holdId, checkoutIdentity) returns `{ ok: true, idempotentReplay: true, booking }`.
   - Reusing the same `idempotencyKey` with different reservation details is rejected with `idempotency_conflict`.
2. **Hold Presence**: Missing/blank `holdId` returns `hold_required`.
3. **Hold Status & Expiry**: Hold must exist (`hold_invalid`), must not be expired (`hold_expired`), and must have status `ACTIVE` (`hold_invalid` if `RELEASED` or `CONVERTED`).
4. **Exact Field Matching (`hold_mismatch`)**:
   - `propertyId`
   - `checkIn` and `checkOut`
   - Normalized `allocations` (merged & sorted by `roomId`), total quantity, and `booking.rooms`
   - `adults` and `children`
   - Sorted `childAges`
   - `idempotencyKey`
   - `checkoutIdentity` (must match when hold is scoped to an identity)
5. **Quote Validity & Recalculation**:
   - Expired quote (`isPriceQuoteExpired`) returns `quote_expired`.
   - Server-style local recalculation via `calculatePriceQuote`; if total changed, returns `quote_changed` with `recalculatedQuoteTotalVnd` so the UI prompts review before retry.
6. **Final Availability Recheck**: Runs `checkAvailability` with `excludeHoldId: booking.holdId`.
7. **Atomic Transition**: Transitions hold `ACTIVE → CONVERTED`, appends immutable booking with recalculated `priceSnapshot`, records `RESERVE` `InventoryAdjustment`, clears `checkoutDraft`, and adds notification.

## Cancellation
`cancelBooking` is idempotent (`alreadyCancelled: true` on repeats), appends a single `RELEASE` `InventoryAdjustment`, marks `inventoryReleased: true`, and keeps `priceSnapshot` strictly immutable.
