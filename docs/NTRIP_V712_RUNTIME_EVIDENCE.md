# NTrip V7.1.2 — Runtime & Live Deployment Evidence

## 1. Live Vercel Production Probe (`https://ntrip-virid.vercel.app/`)
Live deployment verified prior to V7.1.2 closure release is **V7.1.1 (`cc8621f`)** running in **`PUBLIC_DEMO` / `COMMERCIAL_DISABLED`**.

| Endpoint | Method | HTTP Status | Result / Key Response Fields |
| --- | --- | ---: | --- |
| `/build-meta.json` | `GET` | `200` | `{"app":"NTRIP","version":"7.1.1","commit":"cc8621f","builtAt":"2026-12-26T10:54:44.173Z","environment":"PUBLIC_DEMO"}` |
| `/sw.js` | `GET` | `200` | `CACHE_NAME = 'ntrip-static-v711'` |
| `/api/v5/health` | `GET` | `200` | `status:"ok"`, `version:"7.1.1"`, `environment:"PUBLIC_DEMO"`, `allowDemoData:true`, all external integrations `false` |
| `/api/v6/control-center` | `GET` | `200` | `ok:true`, `version:"7.1.1"`, `environment:"PUBLIC_DEMO"`, `commercialMode:"COMMERCIAL_DISABLED"` |
| `/api/v6/jobs/run` | `GET` | `401` | `UNAUTHORIZED` (fail-closed) |
| `/api/v5/payments/payos/webhook` | `GET` | `405` | `VALIDATION_ERROR` (method guard) |
| `/api/v5/payments/payos/webhook` | `POST` | `503` | `INTEGRATION_DISABLED` (fail-closed when PayOS disabled) |
| `/api/v5/admin/refunds/transition` | `GET` | `405` | `VALIDATION_ERROR` (method guard) |
| `/api/v5/admin/reconcile` | `POST` | `405` | `VALIDATION_ERROR` (method guard) |
| `/api/v5/account/export` | `GET` | `401` | `UNAUTHORIZED` (fail-closed) |
| `/api/v5/auth/session` | `GET` | `401` | `UNAUTHORIZED` (fail-closed) |
| `/api/v5/orders/checkout` | `POST` | `400` | `VALIDATION_ERROR` (rejects empty/invalid payload) |

## 2. Local V7.1.2 Verification Status
- `npm install --package-lock-only --no-audit --no-fund && npm ci --dry-run`: **`PASS`**
- `npm run check:secrets`: **`PASS`** (`0` hardcoded credentials across `src/`, `api/`, `server/`, `supabase/`)
- `npm run check:version`: **`PASS`** (`v7.1.2 | SW=ntrip-static-v712 | footer="NTrip v7.1.2"`)
- `npm run check:i18n`: **`PASS`** (`2,244` keys across `vi`/`en`/`zh`/`ja`, `1,914` static usage keys)
- `npm run check:hardcoded-i18n`: **`PASS`** (`0` leaked violations across all `82` TSX files)
- `npm run check:data`: **`PASS`** (`50` destinations + `2,400` listings = `2,450` records, `liveCheckoutCount === 0`)
- `tsc --noEmit` (`lint_applet`): **`PASS`**
- `vite build` (`compile_applet`): **`PASS`**
- `npm run test:run`: **`PASS`** (see final build check in closure turn — **37/37** suites incl. `ntripV712.test.ts`)
- Real Playwright Chromium E2E: **`PASS` (120/120)** (see `docs/NTRIP_V712_BROWSER_ACCEPTANCE.md`)
- Local Vite dev server restarted on `http://127.0.0.1:3000` serving `NTrip v7.1.2`.

## 3. Not Yet Verified
- Live Vercel URL after V7.1.2 push (`build-meta.json` showing `"version":"7.1.2"` and `/sw.js` showing `ntrip-static-v712`): **`NOT_RUN`** (awaiting owner push/deploy).
- External production runtime (Supabase DB/Auth, PayOS, Resend, Sentry, Cron): **`NOT_CONFIGURED`**.
