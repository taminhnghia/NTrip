# NTrip V5.0.0 — Authoritative Pricing Engine

## Exact Integer Arithmetic
- `assertSafeNonNegIntV50` rejects `NaN`, `Infinity`, negative values, fractional amounts, and unsafe integers instead of silently clamping to `0`.
- `allocateExactBigIntV50` performs exact `BigInt` proportional allocation so line-item discounts and shared expenses sum exactly to the total with zero rounding drift.

## Pricing Breakdown (`calculateAuthoritativePricingV50`)
Applies structured policy layers deterministically:
1. Base rate across authoritative occupancy units.
2. Weekend, season, holiday, and time-slot multipliers.
3. Extra-guest fees and validated modifier selections (`validateConfiguredMenuItemV50`).
4. Service fee and tax calculation.
5. Deposit computation (kept separate from earned revenue).
6. Cancellation preview aligned with the selected policy.

## Group Expense Splitting (`allocateTogetherExpenseV50`)
- Supports `equal`, `percent`, and `custom` split modes backed by `BigInt` remainder distribution (`addGroupExpenseSplitV50`).
