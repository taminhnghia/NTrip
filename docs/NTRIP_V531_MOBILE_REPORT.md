# NTrip V5.3.1 — Mobile Report

- **Status**: **Updated & Ready for CI — Local Chromium Execution `BLOCKED`**
- **Viewports Covered**: `320px`, `390px`, `768px` (all 10 tests in `e2e/ntrip-v53.mobile.spec.ts`).

## Fixes Applied
- `390px accommodation detail`: Uses `data-testid="property-card-link"` and `data-testid="property-mobile-book-now-btn"` (also gated on `quote?.valid` in `PropertyDetailPage.tsx`).
- `390px cafe direct checkout`: Uses `data-testid="service-checkout-confirm-btn"`.
- `390px multi-service`: Fixed P0 `variantId` mismatch in `MultiServicePage.tsx` and added strict assertions for `ms-confirm-order-btn` enabled post-lock and exact persisted `masterOrderId` rendered on `/vi/timeline`.

## Required Verification Command
```bash
npx playwright install chromium
npm run test:mobile
```
