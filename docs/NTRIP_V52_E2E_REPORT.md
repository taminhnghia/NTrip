# NTrip V5.2.0 — Playwright E2E Report

- **Local Execution Status**: **`BLOCKED`**
- **Reason**: Playwright Chromium browser binary is not installed in this build sandbox (`~/.cache/ms-playwright` contains only `b` and `daemon`). No Playwright browser run was fabricated or marked passing.
- **Configured Projects (`playwright.config.ts`)**:
  - `smoke`: `e2e/ntrip-v21.smoke.spec.ts` (`@smoke`) — `npm run test:smoke`
  - `desktop`: excludes smoke & mobile; includes `e2e/ntrip-v52.transactions.spec.ts` (30 strict journeys, zero `if (await` skips) — `npm run test:e2e`
  - `mobile`: `e2e/ntrip-v52.mobile.spec.ts` (`320px` & `390px`) — `npm run test:mobile`
- **Artifacts Configured**: `playwright-report/` HTML reporter, `trace: 'retain-on-failure'`, `screenshot: 'only-on-failure'`.
- **Legacy Spec Hygiene**: Removed hardcoded `NTrip v5.1.0` footer assertions from `e2e/ntrip-v25.journeys.spec.ts` and `e2e/ntrip-v51.transactions.spec.ts`.
