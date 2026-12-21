# PRICING RULES — NTrip v1.2.0

All pricing calculations run in `src/services/pricingService.ts` using integer VND rounding and base currency `VND`.

## Quote TTL
- Every `PriceQuote` includes `quoteCreatedAt` and `quoteExpiresAt` (`QUOTE_TTL_MS`).
- `isPriceQuoteExpired(quote, nowMs)` enforces quote freshness prior to confirmation.

## Single Authoritative Voucher Engine (`evaluateVoucher`)
Both `calculatePriceQuote` and `CheckoutPage` call `evaluateVoucher(...)` so displayed eligibility, discount amount, and final payable total can never diverge:

1. **Eligible Subtotal**: `nightlyBaseSumVnd + extraChargesVnd + cleaningFeeVnd - propertyPromoBeforeVnd` (clamped `>= 0`).
2. **Eligibility Checks**:
   - Empty / unknown code (`empty`, `not_found`)
   - Expiry date (`expired`)
   - Remaining demo count (`exhausted`)
   - Destination restriction (`destination_mismatch`)
   - Minimum spend against `eligibleSubtotalVnd` (`min_spend`)
3. **Stacking Policy**:
   - If `deal.allowStackWithPropertyPromo` is true: applies voucher on top of property promo (`applied_stacked`).
   - If non-stackable: compares voucher discount vs property promo discount; keeps the better single discount. When property promo wins, returns `applied: false`, `appliedVoucherDiscountVnd: 0`, and `reason: 'outperformed_by_property_promo'`.
4. **Honesty Rule**: The UI never displays a voucher success message when `appliedVoucherDiscountVnd === 0`.
5. **Non-Negative Floor**: Discounts never produce a negative subtotal or payable total.
