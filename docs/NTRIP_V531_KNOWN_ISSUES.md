# NTrip V5.3.1 — Known Issues & Blockers

1. **Local Chromium Unavailable (`BLOCKED`)**: `~/.cache/ms-playwright` contains no Chromium binary in this container, so `test:smoke`, `test:e2e`, and `test:mobile` cannot run locally here.
2. **Remote CI & Vercel `5.3.1` Pending (`BLOCKED`)**: No `.git` repository exists in this workspace, so pushing `5.3.1`, executing remote GitHub Actions CI, and confirming live `build-meta.json` serves `5.3.1` must be completed outside this container.
3. **CI Artifacts Unavailable Without Auth**: Run #8 Playwright HTML report ZIPs (`playwright-report-desktop`, `playwright-report-mobile`) require GitHub authentication to download.
4. **Demo-Only Persistence**: All orders, holds, quotes, ledger entries, gift passes, and partner records persist locally in browser storage (`PUBLIC_DEMO`); real auth, payments, DB, email/SMS, and live AI remain intentionally disabled (`ENABLE_REAL_* === false`).
5. **Release Status**: **`PILOT_CANDIDATE`**.
