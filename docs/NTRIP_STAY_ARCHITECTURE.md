# NTrip Stay (V1.3.1) — Architecture

- **Engine (`src/services/flexibleStayEngine.ts`)**:
  - Stores and compares all availability intervals as half-open UTC millisecond ranges `[startUtcMs, endUtcMs)` using property timezone `UTC+7`.
  - Prevents turnaround double-counting via `getEffectiveBlockEndMs`: skips implicit `turnaroundMinutes` when `hasExplicitCleaningBlock` is `true` or block kind is `cleaning`/`maintenance`/`blocked`.
  - Maps legacy nightly `DemoBooking` records conservatively into `[checkIn @ checkInTime, checkOut @ checkOutTime)` UTC intervals so hourly slots cannot double-book nightly inventory.
  - Enforces single-unit continuity (`isRoomUnitContinuouslyFree`, `findContinuouslyAvailableUnits`): never stitches gaps from two different room units.
- **Dedicated Store (`src/stores/useFlexibleStayStore.ts`)**:
  - Persisted separately under `ntrip-flexible-stay-v1` (v1) to preserve zero regression risk to `ntrip-demo-store-v2` (v5) and `ntrip-marketplace-store-v1` (v1).
  - Single-use holds bound to `propertyId`, `roomUnitIds`, `startUtcIso`, `endUtcIso`, `ratePlanId`, `adults`, `children`, `rooms`, `checkoutIdentity`, `quoteExpiresAt`, `expectedTotalVnd`, and `idempotencyKey`.
  - Double-click idempotency replay and simulated payment failure hold release handled atomically inside `confirmFlexibleBooking`.
  - `demoSmartLockAdapter` simulates access windows without ever storing or returning real door codes.
  - Reset cleanly alongside core and marketplace stores from `AppLayout.tsx`.
- **Routing (`src/App.tsx`)**:
  - All static `/stays/*` routes (`search`, `near-me`, `hourly`, `day-use`, `overnight`, `long-stay`, `staycation`, `deals`, `collections/:slug`, `destination/:slug`, `:slug/rooms/:roomId`) are registered strictly before `/stays/:slug`.
  - Lazy-loaded via `React.lazy` + `Suspense` inside `/:locale/*`.
- **Localization (`src/locales/{vi,en,zh,ja}.ts`)**:
  - 120 `stay.*` keys added with verified parity across all 4 locales (1,147 total keys each).
