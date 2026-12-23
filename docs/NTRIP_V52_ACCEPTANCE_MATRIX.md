# NTrip V5.2.0 — Pilot Readiness Acceptance Matrix

Legend: `TESTED` | `IMPLEMENTED` | `BLOCKED` | `PRODUCTION_ONLY`

| Gate | Requirement | Status | Evidence / Notes |
| --- | --- | --- | --- |
| Gate 01 | NTrip independent from NTrip Pro | `TESTED` | Zero NTrip Pro imports or shared DB/auth; standalone `PUBLIC_DEMO`. |
| Gate 02 | `PUBLIC_DEMO` default & 9 `ENABLE_REAL_* === false` | `TESTED` | `CAPABILITY_FLAGS` verified in `ntripV52.test.ts` (`V52-T11`). |
| Gate 03 | Client bypass `requireQuoteAndHold: false` rejected | `TESTED` | `submitStructuredOrder` returns `CLIENT_BYPASS_FORBIDDEN` (`V52-T01`). |
| Gate 04 | Authoritative entry rejects missing quote/hold & offline | `TESTED` | `submitAuthoritativeOrderV50` verified (`V52-T02`). |
| Gate 05 | Zero UI callers of legacy `submitStructuredOrder` | `TESTED` | Static scan across `src/pages/` & `src/components/` (`V52-T03`). |
| Gate 06 | Exact BigInt allocation & balanced ledger | `TESTED` | 250 randomized trials in `ntripV51.test.ts` + `reconcilePlatformFinancials()` (`V52-T11`). |
| Gate 07 | Atomic hold replacement & live countdowns | `IMPLEMENTED` | `MultiServicePage.tsx` uses `replaceHoldForQuote` & live 1s countdowns (`V51-T07`, `V52-T08`). |
| Gate 08 | Move 3.0 dual-leg round-trip transfer calculation | `TESTED` | `calculateMobilityPlanV50` splits round-trip into 2 legs (`V51-T09`). |
| Gate 09 | Stable `data-testid` hooks on booking & gift controls | `TESTED` | Verified across `MultiServicePage`, `PassPage`, `RentalsTransfersPages`, `LocalServicesPages` (`V52-T08`). |
| Gate 10 | 4-locale i18n key parity (`vi`, `en`, `zh`, `ja`) | `TESTED` | Verified by `check:i18n` and `V52-T10`. |
| Gate 11 | TypeScript check (`tsc --noEmit`) & Vite production build | `TESTED` | Executed via `lint_applet` + `compile_applet`; `dist/build-meta.json` `5.2.0`/`PUBLIC_DEMO`. |
| Gate 12 | Service worker cache & clean assets | `TESTED` | `ntrip-static-v520`, `public/assets/aistudio/` clean (`V52-T11`). |
| Gate 13 | Mutually exclusive Playwright projects & 30 strict journeys authored | `TESTED` | `smoke` / `desktop` / `mobile` split; zero `if (await` skips (`V52-T04`, `V52-T05`, `V52-T06`). |
| Gate 14 | Live Playwright `@smoke` execution (Chromium) | `BLOCKED` | No Chromium binary in local sandbox (`~/.cache/ms-playwright`). Run via CI workflow. |
| Gate 15 | Live Playwright 30 desktop transaction journeys (Chromium) | `BLOCKED` | No Chromium binary in local sandbox. Run `npm run test:e2e` in `.github/workflows/ci-e2e.yml`. |
| Gate 16 | Live Playwright mobile 320px/390px suite & visual inspection | `BLOCKED` | No Chromium binary in local sandbox. Run `npm run test:mobile` in CI workflow. |
| Gate 17 | Live CI run & Vercel production preview verification | `BLOCKED` | Requires remote GitHub Actions & Vercel deployment trigger. |
| Extra | Real payments, auth, cloud DB, SMS/email/push, live AI | `PRODUCTION_ONLY` | Intentionally disabled in `PUBLIC_DEMO`. |

Overall Release Classification: **`PILOT_CANDIDATE`**
