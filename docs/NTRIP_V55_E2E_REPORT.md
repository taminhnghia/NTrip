# NTrip V5.5 — E2E & Automated QA Report

## Verified Remote Baseline (`V5.3.2` — Commit `ca3f4cc`)
- **GitHub Actions Run**: [`51616666663`](https://github.com/taminhnghia/NTrip/actions/runs/51616666663) (Run #10, `push` to `main`) — **ALL 6/6 JOBS `success`**:
  - Install, Lint, i18n, Unit/Integration & Build (`159541978747`): **PASS**
  - Browser Smoke (`@smoke`) (`159542475613`): **PASS**
  - Browser Desktop Transactions (30 Journeys) (`159542475769`): **PASS**
  - Browser Mobile Transactions (`320/390/768px`) (`159542475435`): **PASS**
  - Deployment Metadata Check (`Vercel PUBLIC_DEMO`) (`159542475606`): **PASS**
  - Aggregate Release Gate (`159543620221`): **PASS**
- **Live Metadata**: `https://ntrip-virid.vercel.app/build-meta.json` confirmed `version: "5.3.2"`, `commit: "ca3f4cc"`, `environment: "PUBLIC_DEMO"`.

## Local `V5.5.0` Verification Results
| Check | Status | Details |
| --- | --- | --- |
| `npm ci --dry-run` | PASS | Lockfile synced to `5.5.0`, exit 0 |
| `npm audit` | PASS | 0 vulnerabilities |
| `npm run check:secrets` | PASS | 0 hardcoded credentials in `src/`, `api/`, `server/`, `supabase/` |
| `npm run lint` (`tsc --noEmit`) | PASS | 0 errors |
| `npm run check:i18n` | PASS | 1,521 keys × 4 locales, 1,224 static `t('...')` keys |
| `npm run test:run` (20 suites) | PASS | **407/407 tests** (Unit: 119/119, Integration incl. V5.4 & V5.5: 288/288) |
| `npm run build` | PASS | `dist/build-meta.json`: `version: "5.5.0"`, `commit: "local"`, `environment: "PUBLIC_DEMO"` |
| `npm run test:smoke` / `test:e2e` / `test:mobile` (`5.5.0`) | `BLOCKED` | No local Chromium binary; execute in GitHub Actions after push |
