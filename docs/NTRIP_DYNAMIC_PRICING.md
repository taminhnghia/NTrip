# NTrip Dynamic Pricing Engine (V1.5.0)

Source: `src/services/dynamicPricingEngine.ts` (`PRICING_ENGINE_VERSION = '1.5.0'`)

## Deterministic Pricing Curve (`prop-1` Demo Reference)
- `2h`: 150,000 VND
- `3h`: 180,000 VND
- `4h`: 240,000 VND
- `5h`: 300,000 VND
- `6h` saver pack: 250,000 VND
- `overnight`: 300,000 VND
- `full_24h`: 450,000 VND

## Rule Precedence & Anti-Stacking
1. Rules sorted by `priority` ascending.
2. Public holidays (`01-01`, `04-30`, `05-01`, `09-02`, `09-03`) override weekend surcharges (`holiday` never stacks with `weekend`).
3. Peak-hour surcharge (`18:00–22:00`) applies to `hourly`/`instant` stays.
4. Promo discounts do **not** stack with member discounts unless `allowPromoStackWithMember: true`.
5. Service fee and tax are computed once on the net taxable subtotal; totals never drop below `0`.

## Best Price Recommendations
`evaluateBestPriceRecommendations` checks `6h` saver, `overnight`, and `full_24h` alternatives and emits an option **only** when the same physical room unit(s) remain continuously free (including cleaning buffer) and `savingsVnd > 0`. The system never auto-changes the guest's selected window.
