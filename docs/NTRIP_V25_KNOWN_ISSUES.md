# NTrip V2.5.0 Known Issues & Limitations

1. **Browser E2E Not Run Locally**: Playwright Chromium binaries are missing in the build sandbox (`~/.cache/ms-playwright` has no browser revision), so `test:smoke` / `test:e2e` / `test:mobile` must be run in CI or a local workstation with Chromium installed.
2. **Navi AI is Local Rule-Based**: No external LLM API key is wired in `PUBLIC_DEMO`. Complex multi-turn reasoning outside supported intents falls back to clarification chips.
3. **No Real Routing/Traffic**: Distance indicators in Nearby Discovery are area/straight-line references only, not live turn-by-turn road navigation.
4. **Demo Data Only**: All bookings, payments, vouchers, coffee orders, partner listings, and NTrip Pro integrations remain simulated client-side via `safeStorage`.
