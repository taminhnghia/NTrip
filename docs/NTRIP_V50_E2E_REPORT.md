# NTrip V5.0.0 — E2E Report (25 Journeys)

## Execution Status
- **Spec file:** `e2e/ntrip-v50.journeys.spec.ts` (**25 journeys**, separate from `@smoke`).
- **Local Chromium execution:** **`BLOCKED`** — Chromium binaries are not installed in `~/.cache/ms-playwright` in this build container. No Playwright browser pass is claimed locally.
- **CI configuration:** Configured to run in GitHub Actions via `.github/workflows/ci-e2e.yml`.
- **Footer assertion update:** `e2e/ntrip-v25.journeys.spec.ts` updated from `NTrip v4.5.0` to `NTrip v5.0.0`.

## Journey Coverage
`e2e/ntrip-v50.journeys.spec.ts` defines 25 isolated browser-context journeys covering:
- `/:locale/v5` Super Experience Platform hub (Stay 3.0 timeline, Move 3.0 routes/round-trip legs, 21-industry storefronts, menu modifier configurator, 12 smart packages, 11 discovery modes, Navi 5.0 3-tier plans, Together BigInt split, Cloud Adapter statuses).
- `/:locale/pass` Gift & Experience Pass issuance and duplicate-safe redemption.
- `/:locale/multi-service` authoritative quote/hold checkout flow.
- `/:locale/admin` V5.0 Financial Control Tower reconciliation banner.
- Direct navigation, refresh persistence, localization (`vi`/`en`/`zh`/`ja`), and mobile viewport checks.

## How to Run Locally (with Chromium)
```bash
npx playwright install chromium
npx playwright test e2e/ntrip-v50.journeys.spec.ts
```
