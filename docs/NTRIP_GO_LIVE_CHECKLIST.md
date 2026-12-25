# NTrip V6.0.0 — Go-Live Checklist

## A. Verified Locally (Codebase Ready)
- [x] `package.json`, `package-lock.json`, `APP_CONFIG.version`, `api/v5/health.ts` aligned at `6.0.0`.
- [x] `public/sw.js` cache bumped to `ntrip-static-v600` with sensitive-route exclusion list.
- [x] All 9 client `ENABLE_REAL_*` flags locked to `false` in `PUBLIC_DEMO`.
- [x] Governance safety flags `ENABLE_MONETARY_REWARDS_REDEMPTION=false` and `ENABLE_AUTO_AFFILIATE_PAYOUTS=false` enforced server-side.
- [x] Secret scan (`npm run check:secrets`): 0 hardcoded credentials.
- [x] Dependency audit (`npm audit`): 0 vulnerabilities.
- [x] i18n parity (`npm run check:i18n`): 1,521 keys across `vi`, `en`, `zh`, `ja`.
- [x] Automated tests (`npm run test:run`): 23 suites passing including `ntripV60.test.ts` and `ntripV60Hardening.test.ts`.
- [x] SMP16 PayOS create auth/origin/DB-amount guard, webhook non-`00` guard, 10s timeout, and cancel endpoint fail-closed guard.
- [x] Commercial pilot controls (`src/config/pilotConfig.ts`) with `ENABLE_PILOT_MODE=false` default.
- [x] Consolidated 11-section draft policy center (`/policies`, `/privacy`, `/terms`) clearly marked `DRAFT`.
- [x] Evidence-backed Production Readiness Matrix integrated in `/admin` Control Center.
- [x] Production build (`vite build`) and TypeScript check (`tsc --noEmit`).

## B. Required Before Commercial Go-Live (External / Pending)
- [ ] Push `6.0.0` to `https://github.com/taminhnghia/NTrip.git` (`main`).
- [ ] Confirm remote GitHub Actions CI passes (static, unit, integration, smoke, desktop E2E, mobile E2E, Vercel verification).
- [ ] Provision independent NTrip Supabase project (never share with NTrip Pro).
- [ ] Apply SQL migrations `0001`, `0002`, `0004`, and `0005` in **PRODUCTION** (skip `0003_ntrip_seed_dev_only.sql`).
- [ ] Configure `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `VOUCHER_SIGNING_SECRET`, `ALLOWED_ORIGINS`, `ALLOW_DEMO_DATA=false`.
- [ ] Configure PayOS merchant keys (`PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`) and complete sandbox webhook signature + non-`00` + amount mismatch + replay tests.
- [ ] Configure Resend (`RESEND_API_KEY`, `EMAIL_FROM`) and verify delivery of all 10 templates.
- [ ] Configure `SENTRY_DSN` and verify PII redaction on a test error event.
- [ ] Obtain legal & business-owner sign-off on all 11 draft sections in `/policies`.
- [ ] Verify database backup schedule and run one staging restore + rollback drill.
- [ ] Populate `PILOT_*` allowlists and caps before enabling `ENABLE_PILOT_MODE=true`.
- [ ] Obtain finance sign-off before enabling monetary reward redemption or affiliate payouts.
