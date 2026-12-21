# NTrip Booking, Payment & Refund Lifecycle (V1.5.0)

Source: `src/services/bookingLifecycleService.ts`

## Booking Lifecycle (12 States)
`DRAFT`, `HELD`, `PENDING_CONFIRMATION`, `PENDING_PAYMENT`, `CONFIRMED`, `CHECKED_IN`, `IN_HOUSE`, `CHECKED_OUT`, `COMPLETED`, `CANCELLED`, `NO_SHOW`, `EXPIRED`.
- Terminal states: `COMPLETED`, `CANCELLED`, `NO_SHOW`, `EXPIRED`.
- Extension allowed in: `CONFIRMED`, `CHECKED_IN`, `IN_HOUSE`.
- Cancellation allowed in: `DRAFT`, `HELD`, `PENDING_CONFIRMATION`, `PENDING_PAYMENT`, `CONFIRMED`.
- Verified Stay review allowed only in: `COMPLETED`.

## Payment Lifecycle (7 States)
`UNPAID`, `PAYMENT_FAILED`, `PARTIALLY_PAID`, `PAID`, `REFUND_PENDING`, `PARTIALLY_REFUNDED`, `REFUNDED`.

## Refund Lifecycle (6 States)
`REQUESTED → APPROVED → PROCESSING → COMPLETED` (plus `REJECTED`, `FAILED → REQUESTED`). Skipping straight from `REQUESTED` to `COMPLETED` is blocked.
