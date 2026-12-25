# NTrip V6.3.0 — Module Acceptance Matrix

Status legend: `PASS` (verified in this container), `PARTIAL`, `BLOCKED` (external credential/service required), `NOT CONFIGURED`, `NOT TESTED` (tool/runtime unavailable in container).

| Module | Automated Logic / Build | Browser / Live External Verification | Overall Status | Notes |
| --- | --- | --- | --- | --- |
| CI Lockfile (`package-lock.json` / `npm ci`) | PASS (`npm ci --dry-run` exit 0) | NOT TESTED (no GitHub Actions push) | PARTIAL | `bun` not installed locally so `bun.lock` not re-synced. |
| Build & TypeScript (`vite build`, `tsc --noEmit`) | PASS | N/A | PASS | Zero TS or Vite compile errors. |
| Security & Secrets (`check:secrets`) | PASS (0 findings) | NOT TESTED (no prod penetration test) | PASS | Baseline server-side validation intact. |
| Release Parity (`check:version`) | PASS (`v6.3.0` / `ntrip-static-v630`) | N/A | PASS | Package, lockfile, SW, `releaseMeta` aligned. |
| Localization (`check:i18n`) | PASS (1,521 keys across vi/en/zh/ja) | NOT TESTED (live visual overflow) | PASS | 1,219 static `t()` keys checked. |
| Canonical Catalog (`check:data` + service) | PASS (50 + 2,400 = 2,450) | NOT TESTED (Playwright click-through) | PASS | 0 dead routes; `?ecoRef=` demo context banner wired. |
| Universal Commerce State Machine | PASS (all 12 modes, `V630-J01..J20`) | NOT TESTED (live DB persistence) | PASS | Coffee, dining, spa, stays, tours, mobility, workshops, tickets, retail, refunds. |
| Smart Map 3.0 (`MapLibre` / `Leaflet OSM`) | PASS (config, bounds, fullscreen, retry) | NOT TESTED (no Playwright Chromium / tile check) | PARTIAL | External `NESTRA` repo inaccessible; not claimed as inspected. |
| Customer Support Center | PASS (`SupportCenterPage` + `api/v6/support/tickets.ts`) | BLOCKED (no live DB) | PARTIAL | Never fakes `persistedToDatabase`. |
| Partner Portal | PASS (catalog summary, onboarding, sub-orders) | BLOCKED (no live DB/auth) | PARTIAL | Independent from NTrip Pro. |
| Admin Portal & Control Center | PASS (catalog card, readiness matrix, env wizard) | BLOCKED (no live DB/monitoring) | PARTIAL | Honest `COMMERCIAL_DISABLED` status displayed. |
| Database Migrations `0001–0007` | PASS (SQL inspection / unit assertions) | NOT TESTED (no `psql`/Docker) | BLOCKED | Needs real Supabase staging/prod run. |
| Payments (`PayOS`) | PASS (mocked signature/replay/RBAC tests) | NOT CONFIGURED | BLOCKED | Requires real merchant keys & webhook test. |
| Email (`Resend`) | PASS (escaped templates + `Idempotency-Key`) | NOT CONFIGURED | BLOCKED | Requires verified sender domain & API key. |
| Error Monitoring (`Sentry`) | PASS (adapter implemented) | NOT CONFIGURED | NOT CONFIGURED | `SENTRY_DSN` unset. |
| Commercial Go-Live | N/A | BLOCKED | **NO-GO** | Safe for `PUBLIC_DEMO` RC only. |
