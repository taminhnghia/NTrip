# NTrip V7.1.1 — Runtime Evidence

## 1. Live Vercel Production Runtime Probe (Baseline V7.1.0 — Commit `ec07b3a`)
Target URL: `https://ntrip-virid.vercel.app/`

| Endpoint | Method | HTTP Status | Verified Response Evidence | Status |
| --- | --- | --- | --- | --- |
| `/build-meta.json` | GET | `200` | `{"app":"NTRIP","version":"7.1.0","commit":"ec07b3a","builtAt":"2026-12-26T09:54:42.967Z","environment":"PUBLIC_DEMO"}` | `PASS` |
| `/sw.js` | GET | `200` | `CACHE_NAME = 'ntrip-static-v710'` | `PASS` |
| `/api/v5/health` | GET | `200` | `status: "ok"`, `version: "7.1.0"`, `allowDemoData: true` | `PASS` |
| `/api/v6/control-center` | GET | `200` | `ok: true`, `version: "7.1.0"`, `commercialMode: "COMMERCIAL_DISABLED"` | `PASS` |
| `/api/v6/jobs/run` | GET | `401` | `UNAUTHORIZED` (fails closed without `CRON_SECRET`) | `PASS` |
| `/api/v5/payments/payos/webhook` | POST | `503` | `INTEGRATION_DISABLED` (live payments disabled) | `PASS` |
| `/api/v5/admin/reconcile` | POST | `405` | `VALIDATION_ERROR` | `PASS` |
| `/api/v5/admin/refunds/transition` | POST | `401` | `UNAUTHORIZED` | `PASS` |
| `/api/v5/account/export` | GET | `401` | `UNAUTHORIZED` | `PASS` |
| `/api/v5/orders/checkout` | POST | `400` | `VALIDATION_ERROR` | `PASS` |
| `/api/v5/auth/session` | GET | `401` | `UNAUTHORIZED` | `PASS` |

## 2. V7.1.1 Local Automated Verification
Executed inside workspace `/app/applet` (after V7.1.1 changes):
- `npm run check:hardcoded-i18n`: `PASS` (`0` strict core violations; `147` reported non-core/secondary/data lines)
- `npm run check:i18n`: `PASS` (`2,091` keys balanced across `vi`, `en`, `zh`, `ja`; `0` empty; `1,763` static `t('...')` usages verified)
- `npm run check:secrets`: Executed in final gate (see final summary)
- `npm run check:version`: Synced `7.1.1` / `ntrip-static-v711`
- `npm run check:data`: 50 destinations + 2,400 listings (`liveCheckoutCount === 0`)
- `npm run lint` (`tsc --noEmit`): Executed in final gate
- `npm run test:run`: **36** automated unit & integration suites (incl. `ntripV711.test.ts`)
- `npm run build` (`vite build`): Emits `dist/build-meta.json` (`version: "7.1.1"`)

## 3. Not Executed In Container (`NOT_RUN`)
- `git push` to `https://github.com/taminhnghia/NTrip.git` (`NOT_RUN` — no `.git` remote in container)
- Vercel Preview / Production deploy of V7.1.1 (`NOT_RUN` — no Vercel CLI/token)
- Playwright Chromium browser execution (`NOT_RUN` — Chromium binary not installed in container)
