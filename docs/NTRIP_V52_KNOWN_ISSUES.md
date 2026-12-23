# NTrip V5.2.0 — Known Issues & Open Blockers

1. **Gate 14–16 (`BLOCKED` locally)**: Playwright Chromium is unavailable in the local sandbox (`~/.cache/ms-playwright` lacks a browser binary). Run `test:smoke`, `test:e2e` (30 journeys), and `test:mobile` (320px/390px) via `.github/workflows/ci-e2e.yml` before promoting from `PILOT_CANDIDATE` to `PILOT_READY`.
2. **Gate 17 (`BLOCKED`)**: Remote CI run and live Vercel deployment verification have not yet been executed in this session.
3. **Legacy compatibility adapter (`submitStructuredOrder`)**: Kept exclusively for migration and legacy unit-test suites (`ntripV35`, `ntripV40`, `ntripV45`); explicit `requireQuoteAndHold: false` bypasses are rejected (`CLIENT_BYPASS_FORBIDDEN`), and zero UI callers exist.
4. **Local persistence only (`PRODUCTION_ONLY`)**: Accounts, multi-device sync, real payments, SMS/email/push, live AI, real maps, and video streaming remain intentionally disabled in `PUBLIC_DEMO`.
