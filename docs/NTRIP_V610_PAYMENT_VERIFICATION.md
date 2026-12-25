# NTrip V6.1.0 — Payment & Financial Verification

**Gateway:** PayOS (`https://api-merchant.payos.vn`)  
**Commercial Payments State:** `ENABLE_REAL_PAYMENTS=false` (`COMMERCIAL_DISABLED`)  
**PayOS Sandbox / Live Credentials:** `NOT CONFIGURED`  
**Live Low-Value Transfer Test:** `NOT TESTED`  
**Executable Fixture & Contract Tests:** `PASS` (`V55-01..03`, `V56-01`, `V60H-01..04`, `V601-03..05`, `V610-03..05`, `V610-11`)

## 1. Executable Runtime Verifications Passed

- **Failure-then-Retry Durability (`V610-03`):** Valid signed webhook with `deferCache: true` leaves cache empty when DB write fails, retry succeeds, and post-commit replay returns `duplicate: true`.
- **Tamper & Mismatch Rejection (`V610-04`):** Invalid HMAC signature throws `401 PAYMENT_SIGNATURE_INVALID`; mismatched integer VND amount throws `409 PAYMENT_AMOUNT_MISMATCH`.
- **Order Ownership (`V601-05`):** `POST /api/v5/payments/payos/create` checks `master_orders.user_id === principal.userId` for non-admin/finance callers.
- **Refund Settlement State Machine (`V610-05`, `V610-11`):** Enforces `REQUESTED -> APPROVED -> PROCESSING -> COMPLETED | FAILED` (and `FAILED -> PROCESSING`), blocks unauthorized roles, blocks direct `REQUESTED -> COMPLETED`, and blocks `COMPLETED` without `providerRefundRef`.
- **No Browser-Redirect Settlement:** Bookings are never marked `PAID` from client redirect query parameters.

## 2. Required Approved Low-Value Live Pilot Test (Pending Credentials)

1. Provision Staging PayOS channel and set `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`.
2. Execute 1 real low-value payment link creation (verify ownership check rejects cross-user request).
3. Verify webhook delivery, replay deduplication, mismatch rejection, unapplied-webhook reconciliation (`ntrip_reconcile_unapplied_payments`), and finance refund transition with real bank reference.
