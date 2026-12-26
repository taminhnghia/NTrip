# NTrip V7.1.0 — Runtime Evidence

## 1. Live Vercel Deployment Probes (Baseline V7.0.4 — Commit `c8e57c8`)
Target origin: `https://ntrip-virid.vercel.app/`

| Endpoint | Method | HTTP Status | Evidence / Key Fields | Result |
| --- | --- | --- | --- | --- |
| `/build-meta.json` | `GET` | `200` | `{"app":"NTRIP","version":"7.0.4","commit":"c8e57c8","builtAt":"2026-12-26T08:37:00.922Z","environment":"PUBLIC_DEMO"}` | `PASS` |
| `/sw.js` | `GET` | `200` | `const CACHE_NAME = 'ntrip-static-v704';` | `PASS` |
| `/api/v5/health` | `GET` | `200` | `"status":"ok"`, `"version":"7.0.4"`, `"validationErrorCodes":[]` | `PASS` |
| `/api/v6/control-center` | `GET` | `200` | `"ok":true`, `"commercialMode":"COMMERCIAL_DISABLED"` | `PASS` |
| `/api/v6/jobs/run` | `GET` | `401` | `UNAUTHORIZED` (`"Authentication required."`) | `PASS` |
| `/api/v5/payments/payos/webhook` | `POST` | `503` | `INTEGRATION_DISABLED` (`"PayOS webhook receiver is disabled until configured."`) | `PASS` |
| `/api/v5/admin/reconcile` | `POST` | `405` | `VALIDATION_ERROR` (`"Method POST not allowed."`) | `PASS` |
| `/api/v5/admin/refunds/transition` | `POST` | `401` | `UNAUTHORIZED` | `PASS` |
| `/api/v5/account/export` | `GET` | `401` | `UNAUTHORIZED` | `PASS` |
| `/api/v5/orders/checkout` | `POST` | `400` | `VALIDATION_ERROR` (`"Invalid checkout payload."`) | `PASS` |
| `/api/v5/auth/session` | `GET` | `401` | `UNAUTHORIZED` (`"Missing Bearer access token."`) | `PASS` |

> Root cause of the prior V7.0.3 `500 FUNCTION_INVOCATION_FAILED` crash is confirmed **RESOLVED** on live Vercel after updating all 99 relative imports across 31 `api/` & `server/` files to explicit `.js` ESM specifiers.

## 2. V7.1.0 Live Deployment & Preview Status
- **GitHub Push (V7.1.0):** `NOT_RUN` — container has no `.git` remote configured.
- **Vercel Preview Deploy (V7.1.0):** `NOT_RUN` — container has no Vercel CLI installed and no linked GitHub push.
- **Re-check after push:** Confirm `https://ntrip-virid.vercel.app/build-meta.json` reports `"version":"7.1.0"`, `/sw.js` serves `ntrip-static-v710`, and `GET /api/v5/health` still returns HTTP `200`.

## 3. Local Static & Automated Verification (V7.1.0)
Executed inside `/app/applet` prior to finishing turn:
- `npm install --package-lock-only --no-audit --no-fund && npm ci --dry-run`
- `npm run check:secrets`
- `npm run check:version` (`v7.1.0` | `ntrip-static-v710`)
- `npm run check:i18n` (`vi`, `en`, `zh`, `ja` parity & placeholder parity)
- `npm run check:data` (50 destinations + 2,400 catalog listings)
- `npm run lint` (`tsc --noEmit`)
- `npm run test:run` (35/35 suites including `ntripV710.test.ts`)
- `npm run build` (`vite build`, emits `dist/build-meta.json` with `version: "7.1.0"`)
