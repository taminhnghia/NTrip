# NTrip V6.0.0 — Rollback & Incident Recovery Plan

## 1. Immediate Commercial Halt (under 2 minutes)
1. In Vercel Project Settings → Environment Variables, set:
   - `ENABLE_PILOT_MODE=false`
   - `ENABLE_REAL_PAYMENTS=false`
2. Trigger a production redeploy (or promote the previous known-good deployment).
3. Verify `/api/v5/health` reports `payosPayments: false`.

## 2. Frontend / Serverless Code Rollback (under 5 minutes)
1. Open Vercel Deployments dashboard.
2. Select the last verified green deployment (currently baseline `5.3.2` / `ca3f4cc`).
3. Click **Instant Rollback / Promote to Production**.
4. Confirm home page, `/vi/stays`, `/en/discover`, and `/api/v5/health` return HTTP `200`.

## 3. Database Rollback Principles
- Migrations `0001`–`0005` are additive; **do not run destructive `DROP TABLE` statements** on live commercial data.
- For bad application writes, pause `ENABLE_REAL_PAYMENTS` and use Supabase Point-in-Time Recovery (PITR) to a staging branch first to inspect discrepancies before restoring.
- Reconcile `ntrip_payment_webhook_events` against PayOS merchant settlement reports before re-enabling webhooks.

## 4. Service Worker Cache Recovery
- Every release bumps `CACHE_NAME` in `public/sw.js` (currently `ntrip-static-v600`).
- Sensitive routes (`/api/`, `/admin`, `/checkout`, `/bookings`, `/profile`, `/support`, etc.) are excluded from caching.
- If a client sees stale assets, bump `CACHE_NAME` and redeploy; clients automatically evict prior caches on activation.

## 5. Escalation Checklist
1. Preserve correlation IDs (`x-correlation-id`) and masked audit logs.
2. Rotate any suspected compromised credential in provider dashboard + Vercel immediately.
3. Document incident timeline, root cause, affected order count, and customer communication.
