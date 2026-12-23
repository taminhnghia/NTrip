# NTrip V5.3.1 — Implementation Status

- **Release Target**: `5.3.1` (baseline `5.3.0`, commit `4e852128d97768333b692525b38d9aa3b9b92a5b`)
- **Operating Mode**: `PUBLIC_DEMO` (all 9 `ENABLE_REAL_* === false`)
- **Independence**: NTrip remains completely independent from NTrip Pro. NTrip Pro was not modified.
- **Release Classification**: **`PILOT_CANDIDATE`** (not promoted to `PILOT_READY` until remote GitHub Actions CI for `5.3.1`, local/CI Chromium E2E, and Vercel `5.3.1` deployment are verified green).

## Completed Work
1. **P0 Multi-Service Transaction Fix (`src/pages/MultiServicePage.tsx`)**: Fixed `buildStructuredItems()` passing `orig.serviceId` instead of `orig.variantId` (which caused `QUOTE_VARIANT_MISMATCH:svc-cafe-table` on checkout). Added `invalidateDraftLock()` across every draft mutation so stale quote/hold IDs cannot linger after editing dates, times, guests, promo codes, items, or schedule order.
2. **Cross-Provider Maintenance Guard (`src/stores/useNTripV35Store.ts`)**: Added supplier ownership check to `addMaintenanceBlock`.
3. **Deterministic Test Hooks (`data-testid`)**: Added stable `data-testid` attributes across `MultiServicePage`, `MultiServiceScheduler`, `CartCheckoutPages`, `PartnerPage`, `CommerceV2Pages`, `TimelinePage`, `PropertyCard`, and `PropertyDetailPage` (also gated mobile `property-mobile-book-now-btn` on `quote?.valid`).
4. **Shared CSV Formula-Injection Protection (`src/utils/csv.ts`)**: Extracted shared `sanitizeCsvCell` and `buildSafeCsv` and wired into `AdminPortalPage.tsx` and `GrowthV2Pages.tsx`.
5. **Localization Parity Recovery**: Added 6 missing UI keys (`property.fromPrice`, `common.all`, `mkt.payableNow`, `mkt.payableLater`, `v50.storefrontSectionsLabel`, `v50.commerceModesLabel`) identically across `vi`, `en`, `zh`, and `ja`, and added a `t('...')` source-key scanner to `src/tests/checkI18n.ts`.
6. **Test Suites Updated & Expanded**: Updated `e2e/ntrip-v53.transactions.spec.ts` (30 strict journeys) and `e2e/ntrip-v53.mobile.spec.ts` (10 responsive tests), added `src/tests/ntripV531.test.ts` (8 regression tests), and updated `src/tests/ntripV53.test.ts` version/SW check.
7. **Version & Cache Bump**: `package.json`, `package-lock.json`, `src/config/appConfig.ts` (`5.3.1`), `public/sw.js` (`ntrip-static-v531`).

## Remaining Blockers
- Local container lacks Playwright Chromium (`~/.cache/ms-playwright` empty).
- Workspace has no `.git` directory; pushing `5.3.1`, running remote GitHub Actions CI, and confirming Vercel `build-meta.json` serves `5.3.1` remain `BLOCKED` until pushed externally.
