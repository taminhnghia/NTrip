# NTrip V5.0.0 — Known Issues & Limitations

1. **Local Playwright Chromium Execution (`BLOCKED`)**: Browser binaries are not present in `~/.cache/ms-playwright` inside this workspace container. Unit/integration/static gates execute locally; full 25-journey Playwright execution runs in CI (`.github/workflows/ci-e2e.yml`).
2. **Browser-Local Persistence (`PUBLIC_DEMO`)**: All state persists in `localStorage` via `safeStorage` (`schemaVersion: 3`). Cross-device sync, PostgreSQL storage, and server-side transactions remain `PRODUCTION_ONLY`.
3. **No Real External Services**: All 13 cloud server adapters (`UNCONFIGURED_SERVER_ADAPTERS_V50`) and `UNCONFIGURED_NAVI_AI_ADAPTER_V50` are intentionally disabled (`realEnabled: false`).
4. **Demo Credentials & Passes**: Customer sign-in (`signInDemoCustomer`), QR codes, and Gift & Experience Passes are local demonstrations only and carry zero real-world validity or financial liability.
5. **Straight-Line Proximity**: Local distance sorting uses Haversine straight-line distance with clear UI disclaimers rather than live road routing.
