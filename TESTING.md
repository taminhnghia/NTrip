# TESTING — NTrip v1.2.0

## Automated Commands & Verified Outputs
- `npm install --no-audit --no-fund` — clean install with zero `ERESOLVE` conflicts (`package-lock.json` generated without `--force` / `--legacy-peer-deps`).
- `npm ci --dry-run --no-audit --no-fund` — exit 0.
- `npm run lint` — `tsc --noEmit` (0 errors).
- `npm run test:run` — passes all 3 suites: `bookingIntegrity.test.ts` (52), `reelsV13.test.ts` (25), and `marketplace.test.ts` (13).
- `npm run check:i18n` — **1,027 keys verified** across `vi`, `en`, `zh`, and `ja` (0 missing, 0 extra, 0 empty, `{placeholder}` parity verified).
- `npm run build` — production Vite build succeeds cleanly (`dist/`).

## Regression Coverage (Tests 31–52)
- Booking hold enforcement: missing hold (`hold_required`), unknown hold (`hold_invalid`), `RELEASED` hold reuse, `CONVERTED` hold reuse.
- Field matching (`hold_mismatch`): `propertyId`, `checkIn`, `checkOut`, room quantities, guest counts, `childAges`, `checkoutIdentity`.
- Idempotency: exact replay (`idempotentReplay: true`) and conflicting payload rejection (`idempotency_conflict`).
- Quote freshness & integrity: expired quote (`quote_expired`) and tampered total (`quote_changed`).
- Voucher consistency: `evaluateVoucher` parity with `calculatePriceQuote` and non-stackable property promo beating voucher (`applied: false`, `appliedVoucherDiscountVnd: 0`).
- Master data counts: 30 destinations, 105 properties, 315 room types, 15 collections, 30 destination guides.
- Recommendations: deterministic scoring/ordering and unavailable exclusion when `requireAvailable: true`.
- Curated collections: strict attribute verification (`private-pool-villas`, `pet-friendly-stays`).
- Wishlist collections: 5 defaults protected from deletion, create/rename/note/move/delete lifecycle.

## Demo Scenarios Quick Guide
- **Scenario B (`prop-2` day `+5`)**: Sold-out middle night blocks overlapping stays.
- **Scenario H (`EXPIRED50`)**: Expired voucher rejected.
- **Scenario I (`DALAT15`)**: Non-stackable promo selects best single discount.
- **Scenario J (`prop-3` days `+2..+6`)**: Last room remaining.
