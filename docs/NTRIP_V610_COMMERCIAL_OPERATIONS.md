# NTrip V6.1.0 — Commercial Operations Runbook

## 1. Core Operational Flows
- **Support Center (`/support`, `/api/v6/support/tickets`):** Authenticated PostgreSQL persistence (`GET`/`POST`/`PATCH`) with booking ownership verification, staff assignment, resolution notes, and immutable ticket history.
- **Cancellation & Refunds (`/api/v5/bookings/[id]/cancel`, `/api/v5/admin/refunds/transition`):**
  1. Cancellation releases inventory blocks atomically and creates `NOT_APPLICABLE` (0 VND) or `REQUESTED` (`REFUND_REQUESTED` liability).
  2. Finance transitions `REQUESTED` → `APPROVED` → `PROCESSING` → `COMPLETED` (requires verified `providerRefundRef`, writes `REFUND_ISSUED`) or `FAILED` (writes `REFUND_REVERSED`, retryable to `PROCESSING`).
- **Transactional Email Outbox (`ntrip_email_deliveries`):** Uses `Idempotency-Key` header and distinguishes `NOT_SENT`, `ACCEPTED_BY_PROVIDER`, `DELIVERED`, `BOUNCED`, `FAILED`.
- **Governance Locks:** `ENABLE_MONETARY_REWARDS_REDEMPTION=false` and `ENABLE_AUTO_AFFILIATE_PAYOUTS=false` remain off until formal finance approval.

## 2. Emergency Kill-Switch & Recovery
- **Disable Pilot Immediately:** Set `ENABLE_PILOT_MODE=false` or `ENABLE_REAL_PAYMENTS=false` in Vercel Environment Variables and redeploy.
- **Repair Unapplied Paid Webhooks:** Call `GET /api/v5/admin/reconcile` (finance/admin JWT) or trigger job `reconcile_unapplied_payments`.
- **Rollback Deployment:** Promote prior verified Vercel deployment SHA (`PUBLIC_DEMO` remains independent from commercial production).
- **Inspect Stuck Jobs:** Query `ntrip_job_dead_letter` (admin-only RLS) after 3 exponential backoff retries (`60s`, `120s`, `240s`).
