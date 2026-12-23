# NTrip V5.2.0 — Vercel Release Checklist

- **Target Deployment**: `https://ntrip-virid.vercel.app/` (independent from NTrip Pro)
- **Local Verification**: Build output verified with `compile_applet` (`dist/build-meta.json` → `version: "5.2.0"`, `environment: "PUBLIC_DEMO"`).
- **Live Vercel Status**: **`BLOCKED`** (live deploy verification requires remote GitHub/Vercel run after CI Chromium gates pass).
- **Environment Constraints**: No paid API keys, no external database credentials, and all 9 `ENABLE_REAL_*` capability flags forced `false` in `PUBLIC_DEMO`.
- **Service Worker**: `public/sw.js` cache bumped to `ntrip-static-v520`; checkout/booking/API paths remain uncached.
