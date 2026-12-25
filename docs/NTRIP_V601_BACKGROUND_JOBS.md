# NTrip V6.0.1 — Background Jobs & Reliability Architecture (SMP17)

**Endpoint:** `POST /api/v6/jobs/run`  
**Database Support:** `supabase/migrations/0006_ntrip_v601_backend_integrity.sql`  
**Code & Auth Tests:** `PASS` (`V601-07`, `V601-08`)  
**Live Scheduled Execution / DB Locking Tests:** `NOT CONFIGURED` / `NOT TESTED`

## 1. Authentication & Isolation

- Requires either:
  1. `Authorization: Bearer <CRON_SECRET>` checked via constant-time `crypto.timingSafeEqual`, **OR**
  2. Authenticated Supabase JWT with role `admin` or `super_admin` (manual operator trigger).
- `CRON_SECRET` is server-only (`src/config/serverEnv.ts`) and verified absent from public health metadata (`V601-08`).
- Fails closed with `503 SERVICE_NOT_CONFIGURED` if `ENABLE_REAL_DATABASE` is not active.

## 2. Supported Jobs

| `jobName` | Behavior | Implementation |
|---|---|---|
| `expire_stale_holds` | Releases expired inventory holds in PostgreSQL. | `db.expireStaleHolds()` |
| `reconcile_unapplied_payments` | Repairs valid signed PayOS webhooks not yet applied to `ntrip_payments`/`ntrip_master_orders` using `FOR UPDATE ... SKIP LOCKED`. | `db.reconcileUnappliedPayments()` |
| `escalate_stale_support_tickets` | Scans up to 100 oldest `OPEN` tickets and counts records older than 24 hours (`processedCount`). Audit-tracked mutations remain explicit via RPC. | `db.selectMany('ntrip_support_tickets', { status: 'OPEN' })` |

## 3. Locking, Retry Backoff & Dead-Letter Queue

- **Atomic Claim:** `ntrip_claim_background_job_atomic(job_name, worker_id, 120)` takes a `FOR UPDATE` row lock on `ntrip_background_jobs`.
  - Rejects concurrent claims while `last_status = 'RUNNING'` and `lock_expires_at > now()` (`reason: 'ALREADY_LOCKED'`).
  - Respects active exponential backoff (`last_status = 'FAILED'` and `next_run_at > now()` -> `reason: 'BACKOFF_ACTIVE'`).
  - Lock TTL clamped to `30–600` seconds so crashed serverless invocations self-heal automatically.
- **Completion & Failure Handling:** `ntrip_complete_background_job_atomic(...)`:
  - **Success:** Logs `OK` in `ntrip_job_runs`, resets `retry_count = 0`, schedules `next_run_at = now() + 5 minutes`.
  - **Failure:** Increments `retry_count`, schedules exponential backoff `LEAST(3600, 30 * 2^retry_count)` seconds (`60s`, `120s`, `240s`...).
  - **Dead-Letter:** Once `retry_count >= max_retries` (default `3`), marks run `DEAD_LETTER`, inserts into `ntrip_job_dead_letter`, and pauses job (`last_status = 'PAUSED'`, `next_run_at = NULL`) pending operator inspection.
- **RLS:** `ntrip_job_runs` and `ntrip_job_dead_letter` allow `SELECT` strictly for `ntrip_is_admin()`.

## 4. Scheduling Notes (Vercel vs. External Scheduler)

- **Important:** `vercel.json` does **not** currently configure Vercel Cron jobs because Vercel Hobby plans restrict cron frequency/limits and cron requests in Vercel use `GET` unless adapted, whereas `POST /api/v6/jobs/run` uses `POST` + JSON body `{ "jobName": "..." }` + `Authorization: Bearer <CRON_SECRET>`.
- **Recommended Production Scheduler Options (`NOT CONFIGURED`):**
  1. **Supabase `pg_cron` + `pg_net`** or **GitHub Actions scheduled workflow** invoking `POST /api/v6/jobs/run` every 5–15 minutes with `Authorization: Bearer $CRON_SECRET`.
  2. **Upstash QStash / Cloudflare Cron / Better Stack** with retry alerts pointing to ops on-call.
  3. **Manual Admin Runbook:** Authorized `admin` / `super_admin` JWT `POST` for incident recovery.
