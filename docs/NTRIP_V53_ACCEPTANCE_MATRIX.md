# NTrip V5.3.0 — Acceptance Matrix (Gates G01–G18)

Legend:
- `TESTED`: Executed and verified passing in this environment.
- `IMPLEMENTED`: Code and automated spec written, pending execution in a browser-capable CI runner.
- `BLOCKED`: Cannot execute locally due to missing runtime dependency or unpushed remote state.
- `PRODUCTION_ONLY`: Requires live commercial infrastructure (intentionally disabled in `PUBLIC_DEMO`).

| Gate | Requirement | Status | Evidence |
|---|---|---|---|
| G01 | Single authoritative `package-lock.json` synced to `5.3.0`, `npm ci --dry-run` exits `0` | `TESTED` | `npm ci --dry-run` exit 0, `V53-01` |
| G02 | CI workflow split (`static_and_unit`, `browser_smoke`, `browser_desktop`, `browser_mobile`, `release_gate`), no `continue-on-error` | `TESTED` | `.github/workflows/ci-e2e.yml`, `V53-03` |
| G03 | Playwright isolated suite reports (`playwright-report/${SUITE}`, `test-results/${SUITE}`) | `TESTED` | `playwright.config.ts`, `V53-02` |
| G04 | Unconditional Quote & Hold enforcement + explicit bypass rejection | `TESTED` | `useNTripV35Store.ts`, `V53-04`..`V53-09` |
| G05 | Legacy regression suites pass against real Quote & Hold | `TESTED` | `ntripV35` (12/12), `ntripV40` (30/30), `ntripV45` (50/50) |
| G06 | Accommodation intervals (hourly/overnight/daily/weekly/monthly), overlap & cancel | `TESTED` | `V53-10`, `V53-11` |
| G07 | Cafe & Restaurant table + non-blocking items + item cancellation policies | `TESTED` | `V53-12` |
| G08 | Wellness multi-guest sequential/parallel + therapist conflict guard | `TESTED` | `V53-13` |
| G09 | Mobility motorbike/car/EV/round-trip 2 legs + deposit excluded from revenue | `TESTED` | `V53-14`, `V53-15` |
| G10 | Workshop/tours sold-out guard, duplicate voucher block, cancel restores capacity | `TESTED` | `V53-16`, `V53-17` |
| G11 | Multi-service mixed itinerary exact totals, discounts, deposits, idempotency | `TESTED` | `V53-18` |
| G12 | Financial reconciliation, `NaN`/negative rejection, CSV formula sanitization | `TESTED` | `V53-19`..`V53-21`, `V53-32` |
| G13 | Partner E2E lifecycle (register → book → confirm → fulfill → maintenance → stale quote → archive guard) | `TESTED` | `V53-22` |
| G14 | Creator attribution/reversal + Gift Pass exhaustion + Group exact splits | `TESTED` | `V53-23`..`V53-25` |
| G15 | 4-locale i18n parity, `5.3.0`/`PUBLIC_DEMO`/`ntrip-static-v530`/9 `ENABLE_REAL_* === false`, TypeScript & Vite build | `TESTED` | `check:i18n`, `tsc --noEmit`, `compile_applet`, `V53-28`..`V53-30` |
| G16 | Desktop Playwright Chromium E2E (`e2e/ntrip-v53.transactions.spec.ts`, 30 journeys) | `BLOCKED` | No Chromium in `~/.cache/ms-playwright` (ready for CI `browser_desktop`) |
| G17 | Mobile/Tablet Playwright Chromium E2E (`e2e/ntrip-v53.mobile.spec.ts`, `320/390/768px`) | `BLOCKED` | No Chromium in `~/.cache/ms-playwright` (ready for CI `browser_mobile`) |
| G18 | Remote GitHub Actions green + Vercel `build-meta.json` serving `5.3.0` | `BLOCKED` | Workspace has no `.git`; live Vercel still serves `ab22c3d` (`5.2.0`) |
| PROD | Real DB, payments, auth, email/SMS, live supplier webhooks | `PRODUCTION_ONLY` | All 9 `ENABLE_REAL_*` flags strictly `false` |
