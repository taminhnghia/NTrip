# NTrip V6.2.0 — Remaining External Blockers

All local code, data quality, version parity, and unit/integration checks are green. The following external items remain open before commercial activation:

| Blocker | Status | Required Action |
| --- | --- | --- |
| Remote Git Push, GitHub Actions CI & Vercel Deploy | `BLOCKED` | No `.git` remote or Vercel CLI token in this container. Push V6.2.0 branch, run full CI incl. Playwright Chromium, verify deployed `ntrip-virid.vercel.app`. |
| Playwright Live Browser Verification (incl. Smart Map 3.0) | `NOT TESTED` | Run `test:smoke`, `test:e2e`, `test:mobile` in CI and visually confirm OpenFreeMap vector tiles + Leaflet OSM raster fallback. |
| Supabase PostgreSQL Project & Migrations `0001–0007` | `NOT CONFIGURED` | Provision Staging/Production Supabase, apply migrations `0001–0007`, verify RLS, role trigger, and concurrent atomic RPCs under load. |
| Supabase Auth Live JWT & RBAC | `NOT CONFIGURED` | Connect live Auth project and test all 8 roles end-to-end. |
| PayOS Sandbox & Production Gateway | `NOT CONFIGURED` | Configure merchant credentials in secret manager and run live sandbox webhook/retry/refund reconciliation test. |
| Resend Transactional Email Outbox | `NOT CONFIGURED` | Set `RESEND_API_KEY`, verify domain DNS, test idempotent delivery status callbacks. |
| Production Self-Hosted Map Tiles | `NOT CONFIGURED` | Point `VITE_MAP_*` to self-hosted CDN tile endpoints before high-traffic commercial launch. |
| NESTRA Private Repo Reference | `BLOCKED` | `taminhnghia/NESTRA` was not publicly indexed; review privately if custom NESTRA styling overrides are desired later. |
| Sentry Monitoring & Alerts | `NOT CONFIGURED` | Set `SENTRY_DSN` and alert routing. |
| Legal & Commercial Policy Sign-Off | `BLOCKED` | Review and approve all 11 draft policy sections at `/policies` before enabling `ENABLE_REAL_*` flags. |
