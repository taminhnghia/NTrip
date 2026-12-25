# NTrip V5.6 — Test Report

## Executed Local Checks (`V5.6.0`)
| Suite / Check | Result | Exact Details |
| --- | --- | --- |
| `npm ci --dry-run` | **PASS** | `package-lock.json` synced to `5.6.0` |
| `npm audit` | **PASS** | 0 vulnerabilities |
| `npm run check:secrets` | **PASS** | 0 findings in `src/`, `api/`, `server/`, `supabase/` |
| `npm run lint` (`tsc --noEmit`) | **PASS** | 0 TypeScript errors |
| `npm run check:i18n` | **PASS** | 1,521 keys × 4 locales, 1,224 static `t('...')` keys verified |
| `npm run test:unit` (5 suites) | **PASS** | **119/119** (`bookingIntegrity` 52, `reelsV13` 25, `marketplace` 13, `flexibleStay` 12, `phase04c` 17) |
| `npm run test:integration` (16 suites) | **PASS** | **298/298** (incl. `ntripV54` 12, `ntripV55` 12, `ntripV56` 10) |
| **Total Automated Suites** | **PASS** | **21/21 suites, 417/417 tests (`EXIT_CODE=0`)** |
| `npm run build` | **PASS** | `dist/build-meta.json`: `version: "5.6.0"`, `commit: "local"`, `environment: "PUBLIC_DEMO"` |
| Playwright E2E (`5.6.0`) | **`BLOCKED`** | No local Chromium binary in `~/.cache/ms-playwright` |

## Verified Remote CI Baseline (`V5.3.2` — `ca3f4cc`)
- GitHub Actions Run [`51616666663`](https://github.com/taminhnghia/NTrip/actions/runs/51616666663): **6/6 jobs `success`** (build/unit, smoke, desktop 30 journeys, mobile, Vercel metadata check, release gate).
