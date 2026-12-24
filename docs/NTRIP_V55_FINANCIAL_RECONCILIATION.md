# NTrip V5.5 — Financial Reconciliation Engine

## Implementation (`server/lib/financialLedger.ts`)
- **Integer-VND Only**: Uses `BigInt` internally with safe-integer bounds checks — zero floating-point arithmetic.
- **Immutable Hash Chain**: Every `ImmutableLedgerEntry` links `prevHash` → SHA-256 `entryHash` (`GENESIS` anchor). `verifyIntegrity()` flags any retroactive tampering (`LEDGER_HASH_CHAIN_BROKEN`).
- **Idempotent Writes**: Repeated appends with the same `idempotencyKey` return `{ duplicate: true }` with zero double-counting.
- **Reconciliation Metrics**: Tracks Gross Booking Value (GBV), discounts, net charges, collected payments, separate refundable deposits held, platform fees, partner payable, creator payable, refund liabilities, settlement payouts, and `unreconciledDeltaVnd`.
- **Exception Monitoring**: Flags `LEDGER_HASH_CHAIN_BROKEN`, `NEGATIVE_DEPOSIT_BALANCE`, `REFUNDS_EXCEED_COLLECTED_PAYMENTS`, and `UNRECONCILED_PAYMENT_DELTA`.
- **Basis-Point Splits**: `calculateCommissionSplitVnd(netAmountVnd, platformFeeBps, creatorBps)` enforces `<= 50%` combined fee cap and exact integer VND conservation (`platformFee + creatorCommission + partnerNet === netAmountVnd`).
- **Verification**: `V55-04`, `V55-05` **PASS** (plus existing V4.5/V5.0/V5.3 reconciliation tests).
