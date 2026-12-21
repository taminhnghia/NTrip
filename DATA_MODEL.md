# DATA MODEL — NTrip v1.1.0

Key TypeScript interfaces live in `src/types/index.ts`:

- **Inventory & Availability:** `OccupancyPolicy`, `InventoryDate`, `RoomInventory`, `RoomAllocation`, `BookingAllocation`, `AvailabilityRequest`, `AvailabilityReasonCode`, `AvailabilityResult`, `InventoryHold` (`ACTIVE | CONVERTED | EXPIRED | RELEASED`), `InventoryAdjustment` (`RESERVE | RELEASE`).
- **Room Combinations:** `RoomCombinationLabel`, `RoomCombination`.
- **Pricing:** `BudgetMode` (`PER_NIGHT | TOTAL_STAY | PER_PERSON`), `NightlyQuoteItem`, `PriceQuote` (with immutable fields + backward-compatible `totalVnd`/`depositVnd` aliases).
- **Search:** `SortOption` (9 modes), `SearchState` (includes `childAges`, `travelStyles`, `budgetMode`, `minBathrooms`, `includeUnavailable`, `flexDays`, `page`).
- **Bookings & Cancellation:** `BookingTimelineEvent`, `CancellationPreview`, `DemoBooking` (`idempotencyKey`, `holdId`, `allocations`, `childAges`, `cancellationPolicy`, `cancellationDeadlineIso`, `cancelledAt`, `inventoryReleased`, `timeline`, `priceSnapshot`).
- **Checkout:** `CheckoutDraft` (`propertyId`, `roomId`, `allocations`, `checkIn`, `checkOut`, `adults`, `children`, `childAges`, `rooms`, `holdId`, `idempotencyKey`, `voucherCode`).
