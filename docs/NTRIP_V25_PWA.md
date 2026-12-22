# NTrip V2.5.0 Safe PWA Support

- **Icons generated in `public/`**:
  - `pwa-192x192.png` (2,800 bytes, `purpose: "any"`)
  - `pwa-512x512.png` (10,669 bytes, `purpose: "any"`)
  - `pwa-maskable-512x512.png` (10,232 bytes, `purpose: "maskable"`, safe-zone padded)
  - `apple-touch-icon.png` (2,524 bytes, 180×180 PNG referenced in `index.html`)
- **Manifest**: `public/manifest.webmanifest` (`id: "/"`, `short_name: "NTrip"`, `display: "standalone"`, separate `any` and `maskable` icon entries).
- **Service Worker**: `public/sw.js` (`CACHE_NAME = 'ntrip-static-v250'`). Handles `SKIP_WAITING` messages triggered by `usePWAUpdate()` banner in `AppLayout.tsx`.
- **Caching Safety**: Never caches `/api/*`, `/checkout`, `/service-checkout`, `/my-bookings`, or `/my-food-orders`.
