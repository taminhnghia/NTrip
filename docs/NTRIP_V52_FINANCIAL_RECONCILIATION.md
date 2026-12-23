# NTrip V5.2.0 — Financial Reconciliation

- **Integer Precision**: `allocateExactBigIntV50` enforces safe-integer bounds, rejects empty/zero-weight positive distributions (`EMPTY_ALLOCATION_WEIGHTS`, `ZERO_TOTAL_WEIGHT_FOR_POSITIVE_AMOUNT`), and preserves exact sums (`checkSum === totalBig`). Verified across 250 deterministic randomized trials in `ntripV51.test.ts`.
- **Ledger Reconciliation**: `reconcilePlatformFinancials()` verifies `subOrderChargesSumVnd === ledgerChargesVnd` and commission remaining consistency inside both unit tests (`V52-T11`) and `/vi/admin`.
- **Refund & Cancellation Safety**: Partial sub-order cancellation updates ledger entries append-only and keeps reconciliation balanced.
- **CSV Export Hardening**: `AdminPortalPage.tsx` sanitizes formula-injection prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) before quoting CSV cells.
- **Live Settlement**: `PRODUCTION_ONLY` (`ENABLE_REAL_PAYMENTS === false`).
