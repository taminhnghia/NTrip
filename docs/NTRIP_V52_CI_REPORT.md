# NTrip V5.2.0 — CI Report (`.github/workflows/ci-e2e.yml`)

- **Pipeline Status**: Configured (`set -euo pipefail`, HTTP readiness polling on `http://127.0.0.1:3000`, `trap cleanup EXIT INT TERM`, `$GITHUB_STEP_SUMMARY` with commit SHA, version, and mode, Playwright HTML/screenshot artifact upload).
- **Remote Execution Status**: **`BLOCKED`** (not executed from inside this local build environment; must run on GitHub Actions upon push/PR or `workflow_dispatch`).
- **Expected CI Suite Commands**:
  - `npm run check:i18n`
  - `npm run lint`
  - `npm run test:run` (15 suites incl. `ntripV52.test.ts`)
  - `npm run build`
  - `npm run test:smoke`
  - `npm run test:e2e`
  - `npm run test:mobile`
