# NTrip V5.3.2 — CI Failure Matrix

## Baseline Comparison (Run `51309991062` / V5.3.1 vs V5.3.2 Local)

| Check / Job | V5.3.1 Remote CI (`51309991062`) | V5.3.2 Local Result | Notes |
| --- | --- | --- | --- |
| `npm ci` | PASS | PASS (`npm ci --dry-run`) | `package-lock.json` synced to `5.3.2` |
| TypeScript (`tsc --noEmit`) | PASS | PASS (0 errors) | Verified via `lint_applet` |
| `check:i18n` | PASS | PASS | 1,521 keys × 4 locales; 1,224 static `t('...')` keys |
| `test:unit` (5 suites) | PASS | PASS (119/119) | `bookingIntegrity` 52, `reelsV13` 25, `marketplace` 13, `flexibleStay` 12, `phase04c` 17 |
| `test:integration` (13 suites) | PASS | PASS (264/264) | Includes new `ntripV532.test.ts` (10/10) |
| Vite production build | PASS | PASS | `dist/build-meta.json`: `version: "5.3.2"`, `commit: "local"`, `environment: "PUBLIC_DEMO"` |
| Browser Smoke | PASS | `BLOCKED` locally | No Chromium binary in `~/.cache/ms-playwright` |
| Desktop Stage A (`J02`, `J10`, `J26`, `--retries=0`) | FAIL (`27/30` in V5.3.1) | `BLOCKED` locally | Added to `.github/workflows/ci-e2e.yml` |
| Desktop Stage B (`npm run test:e2e`) | FAIL (`J02`, `J10`, `J26`) | `BLOCKED` locally | Pending remote push & CI run |
| Mobile (`npm run test:mobile`) | PASS | `BLOCKED` locally | Spec bumped to `NTrip V5.3.2` |
| Vercel `deployment_verification` | SKIPPED | `BLOCKED` remotely | Enabled for `push` to `main` & `workflow_dispatch`; live baseline still `5.3.1` / `7e571e7` |
| Aggregate `release_gate` | FAIL | `PILOT_CANDIDATE` | Requires green remote CI + Vercel `5.3.2` metadata match |
