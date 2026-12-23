# NTrip V5.1.0 — E2E Report (30 Transaction Acceptance Journeys)

## Execution Status
- **Spec file:** `e2e/ntrip-v51.transactions.spec.ts` (**30 journeys**, Journeys 01–30, separate from `@smoke`).
- **Local Chromium execution:** **`BLOCKED`** — Chromium binaries are not installed in `~/.cache/ms-playwright` in this workspace container. No local browser pass is claimed.
- **CI execution:** Configured in `.github/workflows/ci-e2e.yml` with `set -euo pipefail`, HTTP readiness polling (replaces blind `sleep 3`), `trap` cleanup for preview server PID, Chromium install with `--with-deps`, separate `test:smoke` / `test:e2e` / `test:mobile` runs, artifact uploads, and `$GITHUB_STEP_SUMMARY` metadata.

## Brittle Footer Assertions Fixed
- Updated `e2e/ntrip-v21.smoke.spec.ts`, `e2e/ntrip-v25.journeys.spec.ts`, and `e2e/ntrip-v45.journeys.spec.ts` to match `NTrip v5.1.0` / dynamic `NTrip v` prefix.
