# NTrip V6.3.0 — CI & Automated Verification Evidence

## 1. Root Cause & Fix for GitHub Actions Run `51711434785`
- **Symptom**: `npm ci` failed with `EUSAGE` because `package.json` and `package-lock.json` were out of sync.
- **Root cause**: Dependency installation updated `bun.lock` only; `package-lock.json` had zero entries for `maplibre-gl`, `leaflet`, `@types/leaflet`, and `@types/geojson`.
- **Fix**:
  1. Ran `npm install --package-lock-only --no-audit --no-fund` under Node `v22.24.0` / npm `10.9.9`.
  2. Verified `package-lock.json` now records `@types/geojson`, `@types/leaflet`, `leaflet`, and `maplibre-gl` matching `package.json` (`J00-LOCK` PASS).
  3. Re-ran `npm install --package-lock-only --no-audit --no-fund && npm ci --dry-run` after bumping to `6.3.0` → **exit code 0**.
  4. Added `npm run check:data` step to `.github/workflows/ci-e2e.yml` (`static_and_unit` job, after `check:i18n`).
- **Honest limitation**: `bun` is not installed in this container, so `bun.lock` was not re-synced locally.

## 2. Executed Local Checks (V6.3.0)

| Command | Result | Details |
| --- | --- | --- |
| `npm ci --dry-run` | PASS (exit 0) | Verified after V6.3.0 version bump |
| `vite build` (`compile_applet`) | PASS | Production bundle compiled cleanly |
| `tsc --noEmit` (`lint_applet`) | PASS (exit 0) | Zero TypeScript errors |
| `npm run check:secrets` | PASS | 0 hardcoded credentials in `src/`, `api/`, `server/`, `supabase/` |
| `npm run check:version` | PASS | `v6.3.0 \| SW=ntrip-static-v630 \| footer="NTrip v6.3.0"` |
| `npm run check:i18n` | PASS | 1,521 keys across `vi`, `en`, `zh`, `ja`; 1,219 static `t()` keys |
| `npm run check:data` | PASS | `50 destinations + 2400 catalog listings = 2450 total records validated across 6 local media assets (0 errors)` |
| `npm run test:v630` | PASS | `22 PASS / 0 FAIL` (lockfile parity + 25 business journeys) |
| `npm run test:run` | PASS (exit 0) | All 27 unit/integration suites passed |

## 3. Not Run in This Container
- GitHub Actions remote re-run (no git push/remote access in container).
- Playwright browser E2E & visual map tile verification (Playwright Chromium binary not installed in container).
- PostgreSQL migrations `0001–0007` live execution (`psql` / Docker unavailable).
