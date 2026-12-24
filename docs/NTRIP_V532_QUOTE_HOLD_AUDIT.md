# NTrip V5.3.2 — Quote & Hold Lifecycle Audit

## Findings & Fixes

| # | Area | Finding | Fix Applied | Verification |
| --- | --- | --- | --- | --- |
| 1 | `MultiServicePage.invalidateDraftLock()` | Cleared local quote/hold UI state without releasing the active hold in `useNTripV35Store`, leaving abandoned holds blocking inventory for 10 min. | Releases `activeHoldRef.current` via `releaseHoldById(holdId, { sessionId })` before clearing state and rotating `draftKey`. | `V532-05`, `V532-08` |
| 2 | `MultiServicePage` unmount | Navigating away with an uncommitted `ACTIVE` hold left it holding inventory. | Added unmount cleanup calling `releaseHoldById` for `activeHoldRef.current` (`draftKeyRef.current`); clears `activeHoldRef.current = null` immediately before post-confirmation navigation so converted holds are never touched. | `V532-08` |
| 3 | `MultiServicePage` field edits | Changing `destinationSlug` or `paymentMode` did not invalidate the active quote/hold. | Wired `invalidateDraftLock()` into both `onChange` handlers. | `V532-08` |
| 4 | `useNTripV35Store.releaseHoldById()` | Lacked `ACTIVE`-status guard (risking mutation of `CONVERTED` holds), lacked optional `sessionId` ownership check, and filtered blocks without preserving `CONFIRMED` status. | Idempotent return (`false` when missing or `status !== 'ACTIVE'`), verifies `quote.sessionId === options.sessionId` when supplied, only removes non-`CONFIRMED` blocks matching `refId === holdId`. | `V532-05`, `V532-06` |
| 5 | `useNTripV35Store.replaceHoldForQuote()` | Lacked `OLD_HOLD_ALREADY_CONVERTED` and `SESSION_MISMATCH` checks, and could rewrite non-`ACTIVE` hold statuses. | Rejects `oldHold.status === 'CONVERTED'` and cross-session swaps before mutating state; excludes only non-`CONFIRMED` blocks matching `refId === oldHoldId`; only transitions `h.status === 'ACTIVE'` to `REPLACED`. | `V532-07` |
| 6 | `submitAuthoritativeOrderV50()` & Layer 2 | Empty `idempotencyKey`/`sessionId`/`checkoutIntentId` or invalid `guestCount` relied on downstream checks. | Added upfront Layer 3 validation in `submitAuthoritativeOrderV50` and Layer 2 `draftKey` guard (`INVALID_CHECKOUT_INTENT`) in `handleConfirmStructuredOrder`. | `V532-04` |

## Invariants Preserved
- Confirmed orders (`CONFIRMED` blocks) and `CONVERTED` holds can never be released or replaced by client draft cleanup.
- Failed replacement or rejected checkout calls leave existing holds, blocks, orders, ledger entries, and commission rows unchanged.
- All hold/quote enforcement stays independent of NTrip Pro in `PUBLIC_DEMO` mode.
