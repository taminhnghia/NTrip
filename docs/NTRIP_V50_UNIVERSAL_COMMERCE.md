# NTrip V5.0.0 — Universal Commerce Architecture

## Commerce Modes & Checkout Policies
V5.0 unifies multi-service booking under deterministic domain policies (`src/types/v50.ts`, `src/services/v50SuperCoreService.ts`):
- `deriveCommerceModeV50(item)` classifies each service line into its authoritative commerce mode.
- `deriveCheckoutPolicyV50(mode)` enforces deposit, cancellation, quote expiry, and hold requirements per domain without ad-hoc UI flags.

## Authoritative Order Submission
`submitAuthoritativeOrderV50` in `src/stores/useNTripV35Store.ts` removes the optional `requireQuoteAndHold` bypass flag used in earlier versions. Every order must satisfy `validateQuoteHoldBindingV50`:
1. Active, unexpired quote and hold linked to `sessionId` and `checkoutIntentId`.
2. Consistent `guestCount` and valid `guestIndex < guestCount` for multi-guest items.
3. Full coverage of all mandatory resource groups (partial resource holds are rejected).
4. Item-for-item parity (intervals, variants, providers, branches, policies, promo code, `catalogRevision`).
5. Re-validated pricing via `calculateAuthoritativePricingV50`.

## Atomic Hold Replacement
`replaceHoldForQuote` validates the replacement hold against all active blocks (excluding `oldHoldId`) **before** releasing `oldHoldId`. If the replacement fails, the previous hold remains intact.

## Gift & Experience Passes
Issued and redeemed on `/:locale/pass` (`issueGiftPassV50`, `redeemGiftPassV50`) with duplicate-safe redemption checks and explicit demo status (zero real stored-value liability).
