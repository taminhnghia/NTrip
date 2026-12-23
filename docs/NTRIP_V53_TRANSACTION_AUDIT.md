# NTrip V5.3.0 — Transaction Integrity Audit

## Scope Audited
- `src/stores/useNTripV35Store.ts` (`submitStructuredOrder`, `submitAuthoritativeOrderV50`, `issueQuote`, `createHoldForQuote`, `replaceHoldForQuote`, `cancelSubOrder`, `providerRejectSubOrder`)
- `src/services/v50SuperCoreService.ts` (`deriveCheckoutPolicyV50`, `validateQuoteHoldBindingV50`, `allocateExactBigIntV50`, `calculateAuthoritativePricingV50`)
- `src/services/v45OneCoreService.ts` (`validateAuthoritativeQuote`, `createAuthoritativeHold`, `reconcilePlatformFinancials`)
- `src/tests/ntripV35.test.ts`, `src/tests/ntripV40.test.ts`, `src/tests/ntripV45.test.ts`, `src/tests/ntripV50.test.ts`, `src/tests/ntripV51.test.ts`, `src/tests/ntripV52.test.ts`, `src/tests/ntripV53.test.ts`

## Defects Found & Closed in V5.3.0
| ID | Defect | Resolution | Test Proof |
|---|---|---|---|
| TX-53-01 | `submitStructuredOrder` previously only required Quote & Hold when `validationContext.requireQuoteAndHold` was truthy | Unconditionally derives `policyRequiresQuote` / `policyRequiresHold` from `state.unifiedCatalog` via `deriveCheckoutPolicyV50` (and enforces both for non-catalog resource items) | `V53-04`, `V53-05`, `V53-09` |
| TX-53-02 | Nonexistent `qi.unitPriceSnapshotVnd` field reference could cause false mismatches or missed price tamper checks | Compares `qi.basePriceVnd * qi.quantity` and `qi.finalPayableVnd` against `item.priceSnapshotVnd` | `V53-08`, `V50 V5-T09` |
| TX-53-03 | Structural numeric errors (`NaN`, `Infinity`, negative price, fractional qty, negative `guestIndex`) could be masked behind `MISSING_QUOTE` / `QUOTE_PRICE_MISMATCH` | Validates `INVALID_PRICE`, `INVALID_QUANTITY`, `INVALID_GUEST_ASSIGNMENT`, and `INVALID_INTERVAL` immediately alongside `WALK_IN_ONLY` check | `V40 TEST 16`, `V45 T14–T15` |
| TX-53-04 | Legacy tests submitted orders without quotes/holds | Migrated V3.5 Test 11, V4.0, and V4.5 tests to issue real authoritative quotes & holds (zero bypass flags added to `src/`) | `ntripV35`, `ntripV40`, `ntripV45` all green |

## Verified Invariants
- Client-supplied `requireQuoteAndHold: false` is always rejected with `CLIENT_BYPASS_FORBIDDEN`.
- Missing `validationContext` or omitted `requireQuoteAndHold` is rejected with `MISSING_QUOTE`.
- Converted/expired quotes, expired/mismatched holds, stale `catalogRevision`, quantity/guestIndex/interval/price tampering, and deactivated inventory all reject cleanly before state mutation.
- `WALK_IN_ONLY` services cannot be advance-booked or quoted.
- Offline mode rejects confirmation with `OFFLINE_CONFIRMATION_BLOCKED`.
- Duplicate `idempotencyKey` returns the existing order without extra blocks or ledger entries.
