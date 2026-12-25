# NTrip V6.0.0 — Integration Status Matrix

Every external integration clearly distinguishes **implemented**, **configured**, **verified**, and **unavailable** states.

| Integration | Status in `PUBLIC_DEMO` | Code Ready? | External Credentials Needed? | Notes |
| --- | --- | --- | --- | --- |
| Supabase PostgreSQL | `implemented` (inactive) | Yes (`0001`–`0005` + `supabaseDb.ts`) | Yes | Independent project (not shared with NTrip Pro) |
| Supabase Auth | `implemented` (inactive) | Yes (`supabaseAuthClient.ts` + `auth.ts`) | Yes | Demo session simulation active in `PUBLIC_DEMO` |
| PayOS Payments | `unavailable` (disabled) | Yes (`payos.ts` + DB-checked webhook) | Yes | Fails closed until keys & sandbox gates pass |
| Resend Transactional Email | `implemented` (inactive) | Yes (`email.ts`, 10 × 4-locale templates) | Yes | HTML-escaped templates ready |
| Google Maps Server API | `implemented` (offline fallback) | Yes (`geoService.ts` + clustering) | Optional | Haversine + route estimate + clustering work with zero keys |
| NAVI AI / Gemini | `implemented` (local catalog) | Yes (`NaviAIPage.tsx` + `naviConciergeV25.ts`) | Optional | Never fabricates live prices, weather, or bookings |
| Sentry Error Monitoring | `unavailable` (disabled) | Yes (`monitoring.ts` PII scrubber) | Yes (`SENTRY_DSN`) | Disabled automatically in `PUBLIC_DEMO` |
| NTrip Connect (NTrip Pro) | `implemented` (disabled) | Yes (`ntripProSync.ts` + `/api/v6/connect/contracts`) | Optional | Raw-body HMAC-SHA256; NTrip stays 100% independent |
| Marketing Automation | `implemented` (dry-run) | Yes (`/api/v6/marketing/preview`) | Yes (for live email) | Consent-aware, unsubscribe-safe, deduplicated |
| Background Jobs | `implemented` (schema ready) | Yes (`ntrip_background_jobs` in `0005`) | Yes (cron runner) | Tracks hold expiry, reconciliation & queues |
