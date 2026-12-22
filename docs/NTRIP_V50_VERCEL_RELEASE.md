# NTrip V5.0.0 — Vercel Release Guide

## Build & Deployment Settings
- **Default environment:** `PUBLIC_DEMO`
- **Build command:** `npm run build` (emits `dist/build-meta.json` with `"version": "5.0.0"` and `"environment": "PUBLIC_DEMO"`)
- **Output directory:** `dist`
- **Service worker cache:** `ntrip-static-v500` (`public/sw.js`)
- **SPA routing:** Handled by `vercel.json` rewrite rules.
- **Playwright isolation:** Browser binaries are NOT required for ordinary Vercel production builds.

## Pre-Release Hygiene
- `public/assets/aistudio/` must be empty before release.
- All 9 `ENABLE_REAL_*` flags must remain `false` for public demo deployments.
