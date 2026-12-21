# NTrip V2.1.0 Vercel Setup Guide

## Required Safe Environment Variables (PUBLIC_DEMO)
```
VITE_APP_MODE=PUBLIC_DEMO
VITE_DATA_MODE=demo
VITE_SITE_URL=https://ntrip-virid.vercel.app
VITE_ENABLE_INDEXING=false
```
All future production secrets (`STRIPE_SECRET_KEY`, `DATABASE_URL`, `SMTP_PASS`, etc.) must NEVER use the `VITE_` prefix.

## SPA Rewrite & Caching (`vercel.json`)
- Static assets (`/assets/*`, `/src/assets/*`, `build-meta.json`, `manifest.webmanifest`, `icon.svg`, `robots.txt`, `favicon.ico`, `/api/*`) are explicitly excluded from the `/index.html` SPA rewrite.
- `/assets/*`: `public, max-age=31536000, immutable`
- `/index.html`: `no-cache`
- `/build-meta.json`: `no-store`
- Security headers: `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`.

## Verification After Deploy
- `GET /build-meta.json` returns `{ "version": "2.1.0", "mode": "PUBLIC_DEMO", ... }`.
- `GET /robots.txt` returns `Disallow: /`.
- `GET /vi/stays`, `GET /vi/coffee`, `GET /vi/directory`, `GET /vi/diagnostics` return HTTP 200 on hard refresh.
