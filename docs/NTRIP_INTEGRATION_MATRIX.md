# NTrip V6.0.0 — Integration Matrix

| Integration | Status | Server/Client Scope | Key Files | Blockers / Notes |
| --- | --- | --- | --- | --- |
| `PUBLIC_DEMO` Marketplace | **PASS** (Local `6.0.0`; Live Vercel `5.3.2`) | Client | `src/config/appConfig.ts` | Push `6.0.0` to update live Vercel `https://ntrip-virid.vercel.app/` |
| Supabase PostgreSQL & Storage | **NOT CONFIGURED** | Server-only (`service_role`) | `supabase/migrations/0001..0005`, `server/lib/supabaseDb.ts` | Needs independent Supabase project credentials |
| Supabase Authentication & RBAC | **NOT CONFIGURED** | Public URL/anon + Server JWT verify | `src/services/supabaseAuthClient.ts`, `server/lib/auth.ts`, `api/v5/auth/session.ts` | Needs Supabase project + Google OAuth client |
| GDPR Account Export & Deletion | **NOT CONFIGURED** | Auth-gated Server API | `api/v5/account/export.ts`, `api/v5/account/delete.ts` | Needs Supabase auth configured |
| PayOS Payment Gateway (VietQR) | **NOT CONFIGURED** | Server-only | `server/lib/payos.ts`, `api/v5/payments/payos/*` | Auth/origin/DB-amount/non-`00`/timeout hardened; credentials empty & disabled |
| Transactional Email (Resend) | **NOT CONFIGURED** | Server-only | `server/lib/email.ts` (10 templates × 4 locales) | Falls back safely to `FALLBACK_LOGGED` |
| NTrip GEO Engine | **PASS** (Offline) | Client | `src/services/geoService.ts`, `src/components/maps/MapProvider.tsx` | Optional `GOOGLE_MAPS_SERVER_API_KEY` not configured |
| NAVI AI Travel Assistant | **PASS** (Local Rules) | Client | `src/services/naviConciergeV25.ts`, `src/pages/NaviAIPage.tsx` | Optional `GEMINI_API_KEY` not configured; never auto-books |
| NTrip Connect (NTrip Pro Sync) | **NOT CONFIGURED** (Disabled) | Server-only HMAC | `server/lib/ntripProSync.ts`, `api/v5/pro/sync.ts` | Disabled by default; NTrip remains independent |
| Sentry Error Monitoring | **NOT CONFIGURED** | Server-only (PII scrubbed) | `server/lib/monitoring.ts` | Disabled until `SENTRY_DSN` configured |
| Pilot Controls & Kill-Switch | **PASS** | Server/Config | `src/config/pilotConfig.ts` | Locked OFF in `PUBLIC_DEMO` |
| Policies Center (11 sections) | **BLOCKED** (Draft) | Client | `src/pages/PoliciesPage.tsx` | Requires business-owner & legal review |
| SEO / Sitemap / Hreflang / JSON-LD | **PASS** | Client + Static | `index.html`, `public/sitemap.xml`, `src/hooks/useRouteSeo.ts` | Forces `noindex, nofollow` on private routes even when indexing ON |
| Consent-Aware Analytics | **PASS** | Client | `src/services/analyticsService.ts` | Zero events emitted without consent; PII stripped |
