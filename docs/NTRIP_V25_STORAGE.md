# NTrip V2.5.0 Safe Storage Architecture

- **Bug Fixed**: In V2.1, when `localStorage.setItem` threw `QuotaExceededError`, the in-memory `Map` updated while `getItem` continued returning the stale older string from `backing.getItem`.
- **Fix**: Per-key `memoryFallbackKeys` `Set<string>` in `src/utils/safeStorage.ts` ensures `getItem()` returns authoritative in-memory data after any failed write for that key, and clears once a subsequent persistent write succeeds.
- **Wiring Verified**: All 4 persisted Zustand stores now use `createJSONStorage(() => safeStorage)`:
  - `useNTripStore` (`ntrip-demo-store-v2`)
  - `useMarketplaceStore` (`ntrip-marketplace-store-v1`)
  - `useFlexibleStayStore` (`ntrip-flexible-stay-v1`)
  - `useNTripV2Store` (`ntrip-v2-store-v1`)
- **Regression Test**: `src/tests/ntripV25.test.ts` test #02 enforces the v1 → failed v2 → read v2 → recovered v3 invariant.
