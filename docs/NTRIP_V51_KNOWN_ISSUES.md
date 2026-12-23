# NTrip V5.1.0 — Known Issues (Baseline Entering V5.2.0)

1. **Legacy `submitStructuredOrder` optional `requireQuoteAndHold`**: Public UI (`MultiServicePage.tsx`) already routed exclusively through `submitAuthoritativeOrderV50`, leaving zero UI bypasses, but the legacy adapter still accepted `validationContext: { requireQuoteAndHold: false }`. **Closed in V5.2.0** (`CLIENT_BYPASS_FORBIDDEN`).
2. **Route-only checks in `e2e/ntrip-v51.transactions.spec.ts`**: Several V5.1 journeys used conditional `if (await link.count())` skips or only checked `h1` / `body` visibility. **Replaced in V5.2.0** by `e2e/ntrip-v52.transactions.spec.ts` (strict interactive assertions, zero conditional skips) and `e2e/ntrip-v52.mobile.spec.ts`.
3. **Unverified Playwright Chromium execution locally**: `~/.cache/ms-playwright` contains no Chromium binary in the build sandbox. Smoke, desktop 30-journey, and mobile E2E suites remain `BLOCKED` locally and must run in `.github/workflows/ci-e2e.yml`.
4. **Hardcoded footer version assertions in legacy specs**: `ntrip-v25.journeys.spec.ts` and `ntrip-v51.transactions.spec.ts` asserted `NTrip v5.1.0`. **Updated in V5.2.0** to `NTrip v`.
5. **Commercial production features disabled**: Real payments, server-side database, auth, maps, email/SMS/push, live AI, and video streaming remain intentionally disabled (`PUBLIC_DEMO`, all 9 `ENABLE_REAL_* === false`).
