# PRICING RULES — NTrip v1.1.0

File: `src/services/pricingService.ts` (`calculatePriceQuote`)

1. **Strict Date Validation:** Empty, malformed, same-day, or reversed dates return `{ valid: false, nights: 0, totalPayableVnd: 0 }`. Never coerced to 1 night.
2. **Nightly Rates:** Per room, per night uses `rateOverrideVnd ?? (isWeekendNight ? weekendPriceVnd : basePriceVnd)`, multiplied by `seasonalMultiplier` and rounded to integer VND.
3. **Occupancy & Child Ages:** Valid `0` children preserved. Children aged `<= freeChildMaxAge` incur no extra child charge. Extra adults beyond `baseGuests * qty` use extra beds first when available.
4. **Fees:** Cleaning fee scales per room; service fee applies as percentage of `nightlyBaseSumVnd`.
5. **Promotions & Stacking:**
   - Stackable vouchers combine with property discounts.
   - Non-stackable vouchers (e.g., `DALAT15`) apply a **best-single-discount-wins** rule without double-discounting.
   - Optional Demo loyalty discount caps at 5% of `nightlyBaseSumVnd`.
6. **Floor & Rounding:** All amounts rounded to non-negative integer VND. Huge fixed vouchers never create negative totals.
7. **Security Deposit:** `refundableSecurityDepositVnd` is tracked and displayed separately from `totalPayableVnd`.
