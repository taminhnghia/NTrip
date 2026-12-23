# NTrip V5.1.0 — Financial Reconciliation & BigInt Integrity

## Confirmed Fix: `allocateExactBigIntV50`
- Empty weights with `totalAmountVnd > 0` → rejected (`EMPTY_ALLOCATION_WEIGHTS`).
- Zero total weight with `totalAmountVnd > 0` → rejected (`ZERO_TOTAL_WEIGHT_FOR_POSITIVE_AMOUNT`).
- `totalAmountVnd === 0` → returns `weights.map(() => 0)` cleanly.
- Negative, fractional, `NaN`, or unsafe integer inputs → rejected.
- Final conversions checked against `Number.MAX_SAFE_INTEGER` and exact sum `checkSum === totalBig`.

## Property-Based Regression Coverage
- `src/tests/ntripV51.test.ts` (`V51-T05`) executes **250 deterministic randomized trials** including large VND totals (`> 10^10`), verifying zero rounding drift and exact sums across every valid input.
- Platform reconciliation (`reconcilePlatformFinancials`) verified balanced (`balanced: true`) at release gate.
