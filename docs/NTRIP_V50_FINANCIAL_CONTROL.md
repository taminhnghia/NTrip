# NTrip V5.0.0 — Financial Control Tower

## Admin Portal (`/:locale/admin`)
- Updated header badge: `PUBLIC_DEMO · V5.0 Financial Control Tower`.
- Displays live platform reconciliation (`reconcilePlatformFinancials()`), immutable ledger summaries, and clear separation of:
  - Gross service charges (excluding double-subtracted vouchers)
  - Order-level discounts and exact `BigInt` allocations
  - Taxes and service fees
  - Refundable security deposits (non-revenue liability)
  - Demo Gift & Experience Passes (zero real stored-value liability)

## Guarantees
- Immutable idempotent ledger entries maintained across V4.5 → V5.0 schema migration (`schemaVersion: 3`).
- Real payment settlement, bank reconciliation, and accounting ERP exports remain `PRODUCTION_ONLY`.
