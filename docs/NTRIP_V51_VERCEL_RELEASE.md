# NTrip V5.1.0 — Vercel Release & Known Issues

## Vercel Deployment Defaults (`https://ntrip-virid.vercel.app/`)
- **Operating mode:** `PUBLIC_DEMO` (`all ENABLE_REAL_* = false`)
- **Version:** `5.1.0` (`dist/build-meta.json`)
- **Service worker cache:** `ntrip-static-v510` (`public/sw.js`)
- **SPA rewrites & headers:** Configured in `vercel.json` (immutable `/assets/*`, `no-store` for `/build-meta.json` and `/sw.js`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`).
- **No external secrets or paid services required.**

## Known Limitations
1. **Local Playwright Chromium Execution (`BLOCKED`)**: Chromium is absent in `~/.cache/ms-playwright`; full 30-journey browser E2E runs in GitHub Actions (`.github/workflows/ci-e2e.yml`).
2. **Browser-Local Persistence**: Cross-device concurrency, distributed locking, and real transactions remain `PRODUCTION_ONLY`.
3. **Simulated Demo Operations**: Payments, refunds, passes, QR codes, demo customer profiles, and exchange rates are simulated only.
4. **Independence**: NTrip and NTrip Pro remain strictly separate products.
