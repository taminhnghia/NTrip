# NTrip V5.3.0 — Financial Reconciliation & Precision Report

## Accounting Rules Verified
- **Accounting Currency:** Integer `VND` (zero floating-point drift on allocations).
- **Exact-Sum Allocation:** `allocateExactBigIntV50` and `allocateDepositProportionally` guarantee that `sum(subOrderShares) === masterTotal` (`V53-18`, `V53-19`, `V53-25`).
- **Security Deposit Isolation:** `SECURITY_DEPOSIT` entries are tracked separately from `SERVICE_CHARGE` revenue and `PAYMENT_COLLECTION` (`V53-15`).
- **Refund & Receivable Caps:** Cancellations and provider rejections refund at most `allocatedCollectedVnd` and cancel the unpaid remainder via `RECEIVABLE_CANCELLED` (`V53-21`, `V40 TEST 12`).
- **Commission Integrity:** Commission allocations prevent duplicate reversal keys and never reverse more than `originalCommissionVnd` (`V53-23`).
- **Malformed Value Rejection:** `NaN`, `Infinity`, negative numbers, and fractional quantities/prices are rejected before any ledger or block write (`V53-19`, `V40 TEST 16`, `V45 T14`).
- **CSV Export Safety:** `AdminPortalPage.tsx` applies `sanitizeCsvCell` to prefix cells beginning with `=`, `+`, `-`, `@`, `\t`, or `\r` with `'` before CSV quoting (`V53-20`).

## Note
- `GrowthV2Pages.tsx` also provides a demo affiliate CSV export; extending `sanitizeCsvCell` into a shared utility is logged as a low-priority cleanup item in `docs/NTRIP_V53_KNOWN_ISSUES.md`.
- All ledger entries remain `isDemo: true` simulation records in `PUBLIC_DEMO` mode.
