# NTrip V5.3.0 — Known Issues & Limitations

## Release Blockers (Keeping Classification at `PILOT_CANDIDATE`)
1. **Local Playwright Chromium unavailable (`BLOCKED`)**: `~/.cache/ms-playwright` does not contain Chromium binaries in this container. Gates G16 (`e2e/ntrip-v53.transactions.spec.ts`) and G17 (`e2e/ntrip-v53.mobile.spec.ts`) require CI or a browser-capable runner.
2. **Remote CI & Vercel `5.3.0` deploy pending (`BLOCKED`)**: Local workspace snapshot has no `.git` directory; remote GitHub Actions still shows `ab22c3d` (`5.2.0`) failure until V5.3.0 is pushed. Live Vercel `build-meta.json` still serves `5.2.0`.
3. **GitHub Actions raw log download returned HTTP 403**: Anonymous API access cannot fetch archived raw logs for job `158451305729`; exact `npm ci` `EUSAGE` lockfile mismatch was reproduced and verified locally.

## Low-Priority Hygiene / Follow-Up Items
4. **Shared CSV sanitization helper**: `AdminPortalPage.tsx` sanitizes formula injection characters (`sanitizeCsvCell`); `GrowthV2Pages.tsx` affiliate demo CSV export should reuse the same helper in a future polish pass.
5. **Simulated client-side persistence (`PUBLIC_DEMO`)**: Orders, quotes, holds, ledger entries, partner records, and gift passes persist in browser `localStorage` (`ntrip-v35-store-v1`), not a shared multi-user database.
6. **Estimated travel times**: Smart combo travel buffers use deterministic estimates rather than live routing APIs.
7. **Legacy E2E specs**: Earlier `ntrip-v(25|45|50|51|52)` Playwright specs are kept under the `legacy` project (`npm run test:e2e:legacy`) and excluded from default CI to avoid duplicate runtime.
