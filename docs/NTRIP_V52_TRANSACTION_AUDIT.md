# NTrip V5.2.0 — Transaction Integrity Audit

## Scope Audited
- `src/stores/useNTripV35Store.ts` (`submitAuthoritativeOrderV50`, `submitStructuredOrder`)
- `src/services/v50SuperCoreService.ts` (`validateQuoteHoldBindingV50`, `allocateExactBigIntV50`, `calculateMobilityPlanV50`)
- `src/services/v45OneCoreService.ts` (`reconcilePlatformFinancials`)
- `src/pages/MultiServicePage.tsx`
- `src/pages/PassPage.tsx`
- `src/pages/RentalsTransfersPages.tsx`
- `src/pages/LocalServicesPages.tsx`

## Findings & Fixes
1. **Explicit Client Bypass Closed (`CLIENT_BYPASS_FORBIDDEN`)**
   - In `src/stores/useNTripV35Store.ts`, `submitStructuredOrder` now immediately rejects `validationContext: { requireQuoteAndHold: false }` with `{ ok: false, reason: 'CLIENT_BYPASS_FORBIDDEN' }`.
2. **Authoritative Entry Point Verification**
   - Zero callers of `submitStructuredOrder` or `requireQuoteAndHold` exist under `src/pages/` or `src/components/`.
   - `MultiServicePage.tsx` routes exclusively through `submitAuthoritativeOrderV50`, which enforces offline blocking, idempotency, quote/hold binding (`validateQuoteHoldBindingV50`), catalog checks, guest non-overlap, and exact subtotal binding.
3. **Atomic Hold Replacement**
   - `MultiServicePage.tsx` calls `replaceHoldForQuote` rather than releasing an active hold prior to replacement, preserving the prior valid hold on conflict.
4. **Compatibility Adapters Retained Safely**
   - Legacy unit tests (`ntripV35.test.ts`, `ntripV40.test.ts`, `ntripV45.test.ts`) continue to exercise `submitStructuredOrder` strictly for migration/compatibility regression coverage.
