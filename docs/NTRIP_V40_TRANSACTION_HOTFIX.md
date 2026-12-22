# NTrip V4.0.0 — P0 Transaction Integrity Hotfix

## Confirmed V3.5 Defects Repaired
1. **Duration mismatches**: Replaced placeholder durations (`180`m overnight stay, `60`m 24h motorbike) with authoritative intervals in `src/services/v40CatalogService.ts`:
   - 1-night accommodation: `resourceOccupancyMinutes = 1320` (14:00 → 12:00 next day), `blocksGuest = false`.
   - 24h motorbike rental: `resourceOccupancyMinutes = 1440`, `blocksGuest = false` (pickup hours `06–22` separated from continuous occupancy).
2. **Checkout validation gap**: `submitStructuredOrder()` in `src/stores/useNTripV35Store.ts` now validates BEFORE any state mutation: offline state, quote/hold expiration, `WALK_IN_ONLY`, finite positive quantities/non-negative prices, `startMs < endMs`, intra-bundle guest overlap, live `resourceInventory` & `resourceBlocks` (ownership, kind, capacity, duplicate aggregation), and optional promo eligibility.
3. **Deposit allocation & rejection math**: Replaced greedy allocation with largest-remainder `allocateDepositProportionally()`. Added explicit `RECEIVABLE_CANCELLED` ledger entries and strictly capped refunds at collected cash (`1,000,000` order / `200,000` deposit → refund `200,000`, cancel `800,000` receivable, `netRetained = 0`).
4. **Partial commission reversals**: Added `reverseCommissionAllocation()` supporting multiple successive partial reversals, idempotency via `reversalKey`, and clamping so reversed commission never exceeds `originalCommissionVnd`.
5. **Fail-closed ledger appends**: Checked every `appendLedgerEntry()` result and aborted before mutating store state if any append fails.
