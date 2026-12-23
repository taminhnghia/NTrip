# NTrip V5.2.0 — Implementation Status

- **Baseline**: V5.1.0
- **Target Version**: `5.2.0`
- **Operating Mode**: `PUBLIC_DEMO` (all 9 `ENABLE_REAL_*` flags strictly `false`)
- **Release Classification**: **`PILOT_CANDIDATE`** (NOT `PILOT_READY`)
- **Reason for `PILOT_CANDIDATE`**: Local sandbox lacks Playwright Chromium (`~/.cache/ms-playwright` has no browser binary), so Gates 14–17 (live Playwright smoke, desktop 30 journeys, mobile 320px/390px, live CI/Vercel deployment smoke) remain **`BLOCKED`** until executed in GitHub Actions / Vercel.
- **Independence**: NTrip operates independently from NTrip Pro with no shared infrastructure, database, accounts, or inventory.

## Verification Summary
- `npm run check:i18n`: **1,514 keys** × 4 locales (`vi`, `en`, `zh`, `ja`), 0 empty, placeholder parity verified.
- `npm run test:run`: **15/15 suites passed** (`ntripV45` 50/50, `ntripV50` 40/40, `ntripV51` 15/15, `ntripV52` 12/12).
- `tsc --noEmit` (`lint_applet`): **0 errors**.
- Vite production build (`compile_applet`): **PASS** (`dist/build-meta.json` `"version": "5.2.0"`, `"environment": "PUBLIC_DEMO"`).
- Service worker cache: `ntrip-static-v520`.
- Playwright project split: `smoke` (`ntrip-v21.smoke.spec.ts`, `@smoke`), `desktop` (30 strict journeys in `ntrip-v52.transactions.spec.ts`, zero conditional skips), `mobile` (`ntrip-v52.mobile.spec.ts`, `390x844` & `320x640`).
- Local Playwright Chromium execution: **`BLOCKED`** (no browser binary in `~/.cache/ms-playwright`); configured in `.github/workflows/ci-e2e.yml`.
