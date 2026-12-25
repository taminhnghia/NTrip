# NTrip V6.1.0 — Remaining External Blockers (Single Activation Checklist)

All feasible engineering, security, transaction-integrity, versioning, test, and documentation work is complete in V6.1.0. Only the external dependencies below remain outside this container:

| ID | External Blocker | Status | Owner / Action Required |
|---|---|---|---|
| EXT-01 | Push V6.1.0 to GitHub & pass CI (Playwright `smoke`, `desktop` 30/30 incl. J30, `mobile`) | `BLOCKED` | Repo owner: push commit, confirm green CI run (no `.git` remote in container). |
| EXT-02 | Deploy V6.1.0 to Vercel (`PUBLIC_DEMO`, `STAGING`, `PRODUCTION`) & confirm `build-meta.json` | `BLOCKED` | DevOps: deploy via Vercel dashboard/Git integration (no Vercel token in container). |
| EXT-03 | Provision independent NTrip Supabase project & run migrations `0001, 0002, 0004, 0005, 0006, 0007` | `NOT CONFIGURED` | Infra: create Supabase project (skip `0003` on prod), set env vars. |
| EXT-04 | Execute live PostgreSQL RLS, concurrency, refund & pilot-cap tests | `NOT TESTED` | QA/DBA: run against Staging Supabase (`psql`/Docker absent in container). |
| EXT-05 | Database backup & point-in-time restore drill | `NOT TESTED` | DBA: execute restore drill on Staging and verify hash-chained ledger. |
| EXT-06 | PayOS sandbox & approved low-value live pilot transaction | `NOT CONFIGURED` | Finance/Payments: configure `PAYOS_*` in Staging, run webhook/retry/refund test. |
| EXT-07 | Resend API key & domain SPF/DKIM verification | `NOT CONFIGURED` | Ops: verify sender domain and test booking/cancellation email delivery. |
| EXT-08 | Sentry DSN & alert routing | `NOT CONFIGURED` | DevOps: set `SENTRY_DSN` and confirm PII-scrubbed event ingestion. |
| EXT-09 | Background job scheduler (`CRON_SECRET` -> `/api/v6/jobs/run`) | `NOT CONFIGURED` | DevOps: configure `pg_cron`, GitHub Actions cron, or Upstash QStash. |
| EXT-10 | Legal & business sign-off on `/policies` (11 `DRAFT` sections) | `BLOCKED` | Legal/Owner: approve terms, privacy, cancellation, refund, loyalty, affiliate policies. |
| EXT-11 | Custom production domain & `VITE_ENABLE_INDEXING=true` | `BLOCKED` | Marketing/Ops: attach approved domain only after commercial launch sign-off. |

**Commercial Live Payments Verdict:** **`NO-GO`** until `EXT-01` through `EXT-10` report `PASS`.
