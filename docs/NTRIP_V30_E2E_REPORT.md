# NTrip V3.0.0 E2E & Release Validation Report

## Local Sandbox Execution Status
- Unit & regression suite (`npm run test:run`): verified via `tsx` (see final build output).
- TypeScript check (`npm run lint`): verified via `tsc --noEmit`.
- i18n parity check (`npm run check:i18n`): verified.
- Production build (`npm run build`): verified with `dist/build-meta.json` at `3.0.0` (`PUBLIC_DEMO`).
- **Playwright Chromium Browser E2E**: **Not executed in this container** because Playwright Chromium binaries are not installed in `~/.cache/ms-playwright`.

## CI Execution
Run `.github/workflows/ci-e2e.yml` on GitHub Actions (with optional `base_url` input) to execute `npm run test:smoke`, `npm run test:e2e`, and `npm run test:mobile` against either a local `vite preview` server or `https://ntrip-virid.vercel.app/`.
