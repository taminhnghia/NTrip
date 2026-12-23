# NTrip V5.3.1 — Transaction Recovery

## P0 Root Cause: `QUOTE_VARIANT_MISMATCH:svc-cafe-table`
- **Where**: `src/pages/MultiServicePage.tsx` (`BuilderItem` / `catalogToBuilderItem` / `buildStructuredItems`).
- **Defect**: `buildStructuredItems()` constructed structured order items with `variantId: orig.serviceId` instead of the catalog item's real `variantId` (`var-win-2`, `var-combo-2`, `var-90m`, etc.). The authoritative checkout validator in `v50SuperCoreService.ts` correctly rejected the submission with `QUOTE_VARIANT_MISMATCH:svc-cafe-table`, causing `J05`, `J11`, `J25`, `J30`, and the mobile multi-service test to fail.
- **Fix**: Added `variantId: string` to `BuilderItem`, populated it from `svc.variantId`, and passed `variantId: orig.variantId` in `buildStructuredItems()`.

## Stale Quote & Hold Invalidation
- Added `invalidateDraftLock()` in `MultiServicePage.tsx` to clear `activeQuoteId`, `activeHoldId`, expiry timestamps, and conflict messages while rotating `draftKey` whenever any draft parameter changes (`loadComboTemplate`, `handleDateOrTimeChange`, `handleAddFromCatalog`, `guestCount`, `promoCode`, and all `MultiServiceScheduler` item/mode/guest/time mutations).

## Safeguards Verified
- `submitStructuredOrder` and `submitAuthoritativeOrderV50` remain strictly quote-and-hold enforced; no bypass flags were loosened.
- `addMaintenanceBlock` in `useNTripV35Store.ts` now enforces cross-provider supplier ownership (`CROSS_PROVIDER_MAINTENANCE_FORBIDDEN`).
- Regression tests added in `src/tests/ntripV531.test.ts` (`V531-01` through `V531-05`).
- Shared CSV sanitization extracted to `src/utils/csv.ts` and used by both `AdminPortalPage.tsx` and `GrowthV2Pages.tsx`.
