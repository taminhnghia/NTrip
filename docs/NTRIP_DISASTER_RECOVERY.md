# NTrip V6.0.0 — Disaster Recovery, Backup & Rollback Plan

## 1. Recovery Objectives (Target for Commercial Production)
- **RPO (Recovery Point Objective)**: ≤ 24 hours (daily automated backups) / ≤ 5 minutes with Supabase Point-in-Time Recovery (PITR) enabled.
- **RTO (Recovery Time Objective)**: ≤ 30 minutes for frontend/API rollback via Vercel Instant Rollback; ≤ 60 minutes for database restore drill.

## 2. Application & API Rollback Procedure (Vercel)
1. Open Vercel Project Deployments for `ntrip-virid`.
2. Identify the last known-good verified deployment (e.g., `5.3.2` / `ca3f4cc`).
3. Trigger **Instant Rollback** and verify `/build-meta.json` and `/api/v5/health` return the expected version and `status: "ok"`.
4. If an incident affects payments, immediately set `ENABLE_REAL_PAYMENTS=false` in Vercel Environment Variables and redeploy to fail closed without losing browsing capability.

## 3. Database Backup & Migration Safety
- Migrations `0001`–`0005` are strictly additive (`CREATE TABLE IF NOT EXISTS`, `CREATE OR REPLACE FUNCTION`, no destructive `DROP TABLE`).
- Enable daily automated backups + PITR on Supabase before activating `ENABLE_REAL_DATABASE=true` in `PRODUCTION`.
- Always verify migrations on `STAGING` first, export a pre-migration snapshot, and never run `0003_ntrip_seed_dev_only.sql` in `PRODUCTION`.

## 4. Data Retention & Account Deletion
- Active bookings, financial ledger entries, and audit logs are append-only and retained for statutory accounting periods.
- User deletion requests (`/api/v5/account/delete`) require explicit `DELETE MY ACCOUNT` confirmation, log an audit record, and anonymize non-ledger PII while preserving immutable financial records.

## 5. Incident Severity & Escalation
- **P0 (Data leak / double charge / payment mismatch)**: Disable `ENABLE_REAL_PAYMENTS`, freeze settlements, inspect `ntrip_payment_webhook_events` and Sentry alerts, notify engineering lead.
- **P1 (API outage / auth failure)**: Roll back latest deployment, verify Supabase status, check `/api/v6/control-center`.
- **P2 (Non-critical UI / email delay)**: Log ticket, retry queued notifications once provider recovers.
