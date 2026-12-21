# NTrip V2.1.0 Implementation Status

- **Release**: `2.1.0` (`MEGA SPRINT 02: VERCEL FIRST – STABILITY AND CUSTOMER EXPERIENCE`)
- **Mode**: `PUBLIC_DEMO` (default safe mode when env vars are unset)
- **Stage Focus**: Stage 1 (Stable Public Demo on Vercel) & Stage 2 (Customer/Partner Demo Validation)
- **Commercial Production Activation**: Disabled (`ENABLE_REAL_*` flags all `false`)

## Completed Upgrades
1. Single version source driven from `package.json` (`2.1.0`) injected into `__APP_VERSION__`, `__BUILD_ID__`, `__BUILD_TIME__`, and `dist/build-meta.json`.
2. Hardened `vercel.json` (SPA fallback excludes `api/`, `assets/`, `src/assets/`, `build-meta.json`, `manifest.webmanifest`, `icon.svg`, `robots.txt`, `favicon.ico`) + `public/robots.txt` (`Disallow: /`).
3. Validated 4-mode config & 15 capability flags in `src/config/appConfig.ts`.
4. Non-sensitive local diagnostics (`src/services/diagnosticsService.ts`) + `/diagnostics` page.
5. `safeStorage.ts` wrapper with corrupted-key isolation & in-memory fallback + `useNTripV2Store` persist v2 migration.
6. Root + route-level `ErrorBoundary` with single controlled chunk-load recovery guard (`sessionStorage`).
7. Reusable `EntityStates.tsx` and upgraded `SmartImage.tsx` with category icon fallbacks & `src`-change reset.
8. Removed unsafe `?? DEMO_VENUES[0]` fallbacks across all 4 detail routes in `LocalV2Pages.tsx`; added coffee strength (`Nhẹ` / `Vừa` / `Đậm`) selector.
9. Upgraded Global Search V2.1 (`src/services/globalSearchV2.ts`) with city aliases & 10 natural-language intents.
10. Customer-facing footer/nav cleanup (zero `V2`, `Phase`, `v1.3.0`), dynamic `NTrip v2.1.0 · Phiên bản trải nghiệm`, granular Demo Reset confirmation modal, `/directory` grouped services page, and Homepage intent selector + 12-service mobile launcher.
11. Added `src/tests/ntripV21.test.ts` and Playwright smoke spec `e2e/ntrip-v21.smoke.spec.ts`.
