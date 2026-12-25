# NTrip V6.3.0 — Remaining Blockers & Next Steps

NTrip V6.3.0 is **GO for `PUBLIC_DEMO` RC** and **NO-GO for commercial production traffic** until the external items below are closed.

| ID | Priority | Blocker | Status | Required External Action |
| --- | --- | --- | --- | --- |
| BLK-01 | P0 | Remote GitHub Actions verification | NOT TESTED | Push V6.3.0 branch to GitHub to confirm `npm ci`, `check:data`, `test:run`, and Playwright E2E pass on CI runners. |
| BLK-02 | P1 | `bun.lock` synchronization | PARTIAL | Run `bun install` on a machine/runner with `bun` installed if Bun lockfile parity is also required alongside `package-lock.json`. |
| BLK-03 | P0 | Live PostgreSQL / Supabase migrations `0001–0007` | BLOCKED | Provision staging/prod Supabase DB, run migrations `0001–0007`, verify RLS, atomic checkout/pilot RPCs, and live support ticket persistence. |
| BLK-04 | P0 | Live Auth (Supabase Auth) | NOT CONFIGURED | Configure `SUPABASE_URL`, anon/service keys, and test cross-account RBAC end-to-end against real JWTs. |
| BLK-05 | P0 | Payments (PayOS sandbox & live) | NOT CONFIGURED | Supply merchant keys, test signature verification, transient-DB retry replay, amount mismatch rejection, and refund settlement evidence. |
| BLK-06 | P1 | Transactional Email (Resend) | NOT CONFIGURED | Configure verified domain & `RESEND_API_KEY`; confirm `Idempotency-Key` dedup and delivery status reporting. |
| BLK-07 | P1 | Smart Map 3.0 live browser tile & mobile QA | NOT TESTED | Run Playwright Chromium against deployed preview to verify OpenFreeMap primary rendering, Leaflet OSM fallback, fullscreen mode, and offline retry. |
| BLK-08 | P1 | Error Monitoring (Sentry) | NOT CONFIGURED | Set `SENTRY_DSN` in Vercel Project Settings and confirm PII-scrubbed event ingestion. |
| BLK-09 | P2 | Commercial Legal Policy Approval | DRAFT | Legal review and sign-off required on all 11 draft sections in `PoliciesPage` before enabling commercial payments. |
| BLK-10 | P2 | Reference `NESTRA` repository comparison | UNAVAILABLE | If private `taminhnghia/NESTRA` map parity review is required, provide public/authorized access or copy target specs into this repo. |
