# NTrip V2.5.0 E2E & Automated Test Report

## Executed & Passing
- `npm run check:i18n`: **PASS** — 1,277 keys across `vi`, `en`, `zh`, `ja` (0 empty, placeholder parity verified).
- `npm run lint` (`tsc --noEmit`): **PASS** — 0 TypeScript errors.
- `npm run test:run`: **PASS — 162/162 unit & regression tests passing**
  - `bookingIntegrity`: 52/52
  - `reelsV13`: 25/25
  - `marketplace`: 13/13
  - `flexibleStay`: 12/12
  - `phase04c`: 17/17
  - `ntripV2`: 22/22
  - `ntripV21`: 12/12
  - `ntripV25`: 9/9
- `npm run build`: **PASS** — Vite 8.4.4 built cleanly in `1.20s` with `dist/build-meta.json` (`version: "2.5.0"`, `environment: "PUBLIC_DEMO"`).

## Not Executed in This Sandbox (Honest Gap)
- Playwright specs are installed and updated (`e2e/ntrip-v21.smoke.spec.ts`, `e2e/ntrip-v25.journeys.spec.ts`, `playwright.config.ts`).
- `npx playwright --version` reports `1.66.1`, however Chromium browser binaries are not present in `~/.cache/ms-playwright` in this environment.
- Therefore, **browser E2E suites (`npm run test:smoke`, `npm run test:e2e`, `npm run test:mobile`) were NOT executed here**. Run them locally or in CI after `npx playwright install chromium`.
