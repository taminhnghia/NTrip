# NTrip V5.6 — Integration Matrix

| Integration | Status | Server/Client Scope | Key Files | Blockers / Notes |
| --- | --- | --- | --- | --- |
| `PUBLIC_DEMO` Marketplace | **Verified** (`STABLE` `ca3f4cc`) | Client | `src/config/appConfig.ts` | Live on Vercel `https://ntrip-virid.vercel.app/` |
| Supabase PostgreSQL & Storage | **Implemented** (Live: **Blocked**) | Server-only (`service_role`) | `supabase/migrations/0001..0004`, `server/lib/supabaseDb.ts` | Needs independent Supabase project credentials |
| Supabase Authentication & RBAC | **Implemented** (Live: **Blocked**) | Public URL/anon + Server JWT verify | `src/services/supabaseAuthClient.ts`, `server/lib/auth.ts`, `api/v5/auth/session.ts` | Needs Supabase project + Google OAuth client |
| GDPR Account Export & Deletion | **Implemented** (Live: **Blocked**) | Auth-gated Server API | `api/v5/account/export.ts`, `api/v5/account/delete.ts` | Needs Supabase auth configured |
| PayOS Payment Gateway (VietQR) | **Implemented** (Live: **Blocked**) | Server-only | `server/lib/payos.ts`, `api/v5/payments/payos/*` | Disabled until merchant credentials + sandbox E2E pass |
| Transactional Email (Resend) | **Implemented** (Live: **Blocked**) | Server-only | `server/lib/email.ts` (10 templates × 4 locales) | Falls back safely to `FALLBACK_LOGGED` |
| NTrip GEO Engine | **Verified** (Offline) | Client | `src/services/geoService.ts`, `src/components/maps/MapProvider.tsx` | Optional `GOOGLE_MAPS_SERVER_API_KEY` not configured |
| NAVI AI Travel Assistant | **Verified** (Local Rules) | Client | `src/services/naviConciergeV25.ts`, `src/pages/NaviAIPage.tsx` | Optional `GEMINI_API_KEY` not configured; never auto-books |
| NTrip Connect (NTrip Pro Sync) | **Implemented** (Disabled) | Server-only HMAC | `server/lib/ntripProSync.ts`, `api/v5/pro/sync.ts` | Disabled by default; NTrip remains independent |
| Sentry Error Monitoring | **Implemented** (Live: **Blocked**) | Server-only (PII scrubbed) | `server/lib/monitoring.ts` | Disabled until `SENTRY_DSN` configured |
| SEO / Sitemap / Hreflang / JSON-LD | **Verified** | Client + Static | `index.html`, `public/sitemap.xml`, `src/hooks/useRouteSeo.ts` | Keeps `noindex, nofollow` in `PUBLIC_DEMO` |
| Consent-Aware Analytics | **Verified** | Client | `src/services/analyticsService.ts` | Zero events emitted without consent; PII stripped |
