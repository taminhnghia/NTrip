# NTrip V2.5.0 Vercel Release Notes

- `vercel.json` excludes `/api/*`, `/assets/*`, `/build-meta.json`, `/manifest.webmanifest`, `/sw.js`, `/offline.html`, `/pwa-*.png`, `/apple-touch-icon.png`, `/icon.svg`, `/robots.txt`, and `/favicon.ico` from the SPA rewrite to `/index.html`.
- `/sw.js` serves with `Cache-Control: no-cache, no-store, must-revalidate` so browser clients detect new service worker versions promptly.
- Default mode remains `PUBLIC_DEMO` with `robots.txt` set to `Disallow: /` and all 9 `ENABLE_REAL_*` flags disabled.
- Deployment status: **Ready to push/deploy to Vercel** (live deployment not executed from this sandbox).
