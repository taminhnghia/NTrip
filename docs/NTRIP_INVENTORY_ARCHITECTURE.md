# NTrip Inventory Architecture (V1.5.0)

- **Physical Room Units**: Every room type maps to discrete `RoomUnit` records (`src/data/stayMasterData.ts`).
- **Half-Open UTC Intervals**: All availability checks use `[startUtcMs, endUtcMs)` with `turnaroundMinutes` cleaning buffers (without double-counting explicit cleaning blocks).
- **No Unit Stitching**: A continuous stay must be satisfied by the same physical room unit(s) for the entire duration.
- **Instant Availability Codes**: `computeInstantAvailabilityStatus` evaluates real unit blocks at offsets `[0, 15, 30, 60, 120, 180, 240]` minutes to derive `AVAILABLE_NOW`, `READY_15M`, `READY_30M`, `READY_60M`, `CLEANING`, `AVAILABLE_SOON`, `SOLD_OUT`, or `OUT_OF_SERVICE`.
- **Cross-Tab Demo Sync**: `useFlexibleStayStore` (`ntrip-flexible-stay-v1`, persist `version: 2`) uses `BroadcastChannel('ntrip-flex-sync-v15')` and `storage` events with an `isApplyingRemote` guard to avoid ping-pong loops. This synchronizes tabs on the same browser only; it does **not** prevent cross-device double booking.
