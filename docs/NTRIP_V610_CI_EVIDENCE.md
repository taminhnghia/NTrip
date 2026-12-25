# NTrip V6.1.0 — CI & Automated Test Evidence

**Baseline Failed Run:** GitHub Actions `51707415022` (commit `6bdce3d9e949d1ff7d28cb55e58df1b0ea24b38f`) — Desktop 29/30 (`J30` failed on stale `'NTrip v5.3.2'` footer expectation).  
**Root Cause Fix:** Replaced hardcoded version expectations in `e2e/ntrip-v53.transactions.spec.ts` (line 533) and `e2e/ntrip-v52.transactions.spec.ts` (line 325) with canonical `readReleaseMetadata().footerLabel`, and added `npm run check:version` to `.github/workflows/ci-e2e.yml`.

## 1. Executed Local Checks (V6.1.0)

| Check | Command | Output Summary | Status |
|---|---|---|---|
| Secret Scan | `npm run check:secrets` | `0` hardcoded credentials in `src/`, `api/`, `server/`, `supabase/` | `PASS` |
| Version Consistency | `npm run check:version` | `v6.1.0 \| SW=ntrip-static-v610 \| footer="NTrip v6.1.0"` | `PASS` |
| 4-Locale i18n Parity | `npm run check:i18n` | `1521` keys × `vi`/`en`/`zh`/`ja`, `1224` static `t()` keys verified | `PASS` |
| Dependency Audit | `npm audit --json` | `0` info, `0` low, `0` moderate, `0` high, `0` critical | `PASS` |
| TypeScript Strict Check | `tsc --noEmit` (`lint_applet`) | Exit code `0` | `PASS` |
| Production Build | `vite build` (`compile_applet`) | Build succeeded (`dist/build-meta.json` emitted) | `PASS` |
| Unit & Integration Suites | `npm run test:run` | `25` suites (`5` unit + `20` integration), `469` passing assertions, `0` failures | `PASS` |

## 2. Remote CI & Browser E2E Status

| Job | Status | Notes |
|---|---|---|
| GitHub Actions `static_and_unit` | `BLOCKED` | Awaits pushing V6.1.0 commit to GitHub (no `.git` remote in container). |
| GitHub Actions `browser_smoke` | `BLOCKED` | Requires Playwright Chromium in CI. |
| GitHub Actions `browser_desktop` (30 journeys incl. J30) | `BLOCKED` | J30 root cause fixed & guarded by `check:version`; awaits CI run. |
| GitHub Actions `browser_mobile` (320/390/768px) | `BLOCKED` | Requires Playwright Chromium in CI. |
| GitHub Actions `deployment_verification` (`build-meta.json`) | `BLOCKED` | Requires Vercel deployment of V6.1.0 commit. |

## 3. GitHub Actions Dependency Check

`.github/workflows/ci-e2e.yml` uses `actions/checkout@v4`, `actions/setup-node@v4`, `actions/upload-artifact@v4`, and `actions/download-artifact@v4` (all current major `v4` releases; zero deprecated `v2`/`v3` actions).
