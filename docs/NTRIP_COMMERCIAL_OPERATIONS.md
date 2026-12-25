# NTrip V6.0.0 — Commercial Operations Runbook

## 1. Roles & Least-Privilege Access
- `customer`: Own trips, bookings, vouchers, companions, tickets, GDPR export/deletion.
- `creator`: Creator Studio and content attribution read.
- `partner_staff` / `partner_owner`: Tenant-scoped listings, availability, and orders.
- `support`: View/reply/resolve support tickets (`api/v6/support/tickets`) without finance/admin access.
- `finance`: Financial reconciliation (`api/v5/admin/reconcile`), payment fees, BI metrics, settlement review.
- `admin` / `super_admin`: Production Control Center, dispute resolution, manual affiliate settlement approval.

## 2. Transaction & Financial Controls
- **Booking & Pricing**: Server-authoritative quotes, atomic hold reservation, idempotency keys, signed QR vouchers using stored quote totals.
- **PayOS Webhook Reconciliation**: Verifies HMAC-SHA256 checksum, fetches authoritative `amount_vnd` from `ntrip_payments`, and processes idempotently via `ntrip_record_payment_webhook_atomic`.
- **Promotions**: Enforced non-stacking (`UNIQUE (master_order_id)`), min spend, active window, guest threshold, usage limit, and remaining budget cap.

## 3. Loyalty, Affiliate & Settlement Governance
- **NTrip Rewards**: Four tiers (`Explorer`, `Voyager`, `Adventurer`, `Elite`) with 365-day expiration. Points ledger is append-only and server-authoritative. **Monetary redemption stays OFF** until approved.
- **Affiliate Payouts**: Self-referrals (matching user ID, code, or email) are flagged and blocked. Settlements require manual review (`REQUESTED` → `APPROVED_MANUAL_PAYOUT`); **automatic payouts remain OFF**.

## 4. Customer Support & Marketing Automation
- Support tickets track `OPEN` → `IN_REVIEW` → `WAITING_CUSTOMER` → `RESOLVED` / `CLOSED`, linked to booking refs and CSAT 1–5 surveys.
- Marketing automation covers 8 lifecycle triggers, checks consent and unsubscribe flags before sending, and deduplicates via `UNIQUE (campaign_id, user_id, channel)`.
