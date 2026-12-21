# NTrip Financial Ledger & Summary Engine (V1.5.0)

Source: `src/services/bookingFinancialEngine.ts`

## Core Formulas (Integer VND)
- **Booking total** = `originalConfirmedCharges + additionalCharges + extensionCharges + cancellationFees - discounts - reversedCharges` (clamped `>= 0`).
- **Net paid** = `max(0, paymentsReceived - refundsCompleted)`.
- **Outstanding balance** = `max(0, bookingTotal - netPaid)`.
- **Customer credit** = `max(0, netPaid - bookingTotal)`.
- **Security deposit** (`SECURITY_DEPOSIT_HOLD` / `SECURITY_DEPOSIT_RELEASE`) is tracked **separately** and excluded from `bookingTotal` and `netPaid`.

## Idempotency & Refund Safety
- Every ledger mutation requires an `idempotencyKey`; duplicate keys are rejected without double-posting.
- `settleRefundInLedger` voids the corresponding `PENDING` `REFUND_REQUEST` entry before posting `REFUND_COMPLETED` and rejects duplicate refund settlements (`duplicate_refund`).
- `derivePaymentStatus` strictly distinguishes `REFUND_PENDING`, `PARTIALLY_REFUNDED`, and `REFUNDED`.

## Verified Regression Examples (`src/tests/phase04c.test.ts`)
- **Example A (Unpaid Add-on Cancel)**: Original 500,000 + Paid 500,000 + Extension 100,000 + Unpaid Add-on 50,000 → `bookingTotal = 650,000`, `outstanding = 150,000`. Cancel unpaid add-on → `bookingTotal = 600,000`, `outstanding = 100,000`, `refund = 0`.
- **Example B (Paid Add-on Cancel & Refund)**: Original 500,000 + Paid Add-on 100,000 + Paid 600,000 → Cancel add-on → `bookingTotal = 500,000`, `refundsPending = 100,000`, `outstanding = 0`, `paymentStatus = REFUND_PENDING`. Settle refund → `netPaid = 500,000`, `refundsPending = 0`, `outstanding = 0`, `customerCredit = 0`.
