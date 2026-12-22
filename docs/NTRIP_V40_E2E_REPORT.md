# NTrip V4.0.0 — E2E & Verification Report

- **Local Unit/Integration & Regression Tests**: Executed via `npm run test:run` (includes all 30 tests in `src/tests/ntripV40.test.ts`). See final release output for exact pass counts.
- **i18n Parity**: Verified via `npm run check:i18n` across `vi`, `en`, `zh`, `ja`.
- **Build & Type Check**: Verified via `vite build` (`dist/build-meta.json` version `4.0.0`, `environment: PUBLIC_DEMO`) and `tsc --noEmit`.
- **Playwright Chromium E2E (`e2e/ntrip-v25.journeys.spec.ts`)**: **BLOCKED** locally because the container does not include Chromium binaries (`~/.cache/ms-playwright`). Configured to execute automatically in GitHub Actions (`.github/workflows/ci-e2e.yml`).
