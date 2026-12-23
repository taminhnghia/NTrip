# NTrip V5.1.0 — Domain Ownership & Transaction Core

## Product Independence
NTrip and NTrip Pro are completely independent products. Zero shared databases, accounts, inventory, or code changes in NTrip Pro.

## Single Authoritative Transaction Path
All public multi-service checkout flows route through `submitAuthoritativeOrderV50` (`src/stores/useNTripV35Store.ts`) with zero optional UI bypass flags:
1. Catalog validation & commerce mode derivation.
2. Authoritative `BigInt`-safe pricing.
3. Availability validation & mandatory resource check.
4. Quote creation (`issueQuote`) bound to `sessionId` and `checkoutIntentId`.
5. Atomic hold creation/replacement (`createHoldForQuote` / `replaceHoldForQuote`).
6. Explicit customer acceptance before expiry (no silent regeneration).
7. Idempotent order creation, hold conversion, ledger entry append, and demo voucher output.

## Legacy Compatibility
- `submitStructuredOrder` remains solely as a compatibility adapter for legacy V3.5/V4.0/V4.5 automated test suites.
- Persisted records remain safely migrated to `schemaVersion: 3`.
