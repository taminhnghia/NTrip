# NTrip V7.1.0 — Remaining Blockers & Honest Status

Commercial activation remains **`NO-GO`**. Public Demo remains **`GO`** once pushed to GitHub / Vercel.

## 1. Environment & CI Limitations (This Container)
- **GitHub Push (`NOT_RUN`):** This workspace container has no `.git` directory or remote configured. Push generated changes to `https://github.com/taminhnghia/NTrip.git` to trigger GitHub Actions CI.
- **Vercel Preview/Production Deploy of V7.1.0 (`NOT_RUN`):** No Vercel CLI is available in this container. Live Vercel currently serves verified **V7.0.4** (`c8e57c8`).
- **Playwright Chromium Execution (`NOT_RUN`):** Chromium binary is not installed in this container. Run `e2e/ntrip-v710-industries.spec.ts` and `e2e/ntrip-map-acceptance.spec.ts` inside GitHub Actions CI after push.

## 2. External Service Configuration (Commercial Gate 4 — All `NOT_CONFIGURED`)
- **Supabase PostgreSQL** (dedicated NTrip project, separate from NTrip Pro) + run migrations `0001 -> 0002 -> 0004 -> 0005 -> 0006 -> 0007` (skip `0003`) + backup/PITR restore drill.
- **Supabase Auth** (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `ENABLE_REAL_AUTH`, callback URLs, 8-role RBAC live tests).
- **PayOS** merchant/sandbox credentials + register webhook `https://<YOUR_DOMAIN>/api/v5/payments/payos/webhook`.
- **Resend** transactional email key + SPF/DKIM/DMARC domain verification.
- **Sentry** DSN (`SENTRY_DSN`) for error monitoring & alert routing.
- **Cron Scheduler** (`CRON_SECRET`) calling `/api/v6/jobs/run`.
- **Domain & DNS** custom HTTPS domain + `VITE_SITE_URL`, `APP_URL`, `ALLOWED_ORIGINS`.

## 3. Legal & Business Approvals
- All 11 policy sections published at `/policies` remain **DRAFT** templates awaiting business-owner and legal sign-off.
- Keep `ENABLE_MONETARY_REWARDS_REDEMPTION=false`, `ENABLE_AUTO_AFFILIATE_PAYOUTS=false`, `ENABLE_NTRIP_PRO_SYNC=false`, and `COMMERCIAL_DISABLED` until signed off.

## 4. Secondary Localization Cleanup (Non-Blocking for Public Demo)
While core discovery, search, local services, Today, NTrip Pass, Planner, and Catalog Detail pages are now fully localized across `vi`/`en`/`zh`/`ja`, static audit still shows residual hardcoded Vietnamese sample/demo copy in these secondary demo modules:
- `src/pages/MobilityV2Pages.tsx` (~132 non-comment lines)
- `src/pages/GrowthV2Pages.tsx` (~73 non-comment lines)
- `src/pages/HubPages.tsx` (~58 non-comment lines)
- `src/pages/CommerceV2Pages.tsx` (~53 non-comment lines)
- `src/pages/NaviAIPage.tsx` (~37 non-comment lines)

Schedule these for a dedicated follow-up localization pass before commercial multi-language launch.
