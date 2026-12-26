# NTrip V7.1.2 — Remaining Blockers & Honest Status Ledger

Commercial launch status remains **`NO-GO`** until every `BLOCKER` below is resolved by the project owner. Zero internal code defects remain open in V7.1.2.

| ID | Category | Status | Owner | Description & Resolution Path |
| --- | --- | --- | --- | --- |
| B-01 | Release Deploy | `NOT_RUN` | Owner / CI | Push V7.1.2 from workspace to GitHub (`taminhnghia/NTrip`) and verify Vercel deploys `build-meta.json` `version: "7.1.2"` and `/sw.js` `ntrip-static-v712`. |
| B-02 | Database | `NOT_CONFIGURED` | Owner | Provision independent NTrip Supabase PostgreSQL project (do not share with NTrip Pro) and apply migrations `0001`, `0002`, `0004`, `0005`, `0006`, `0007` (skip `0003`). |
| B-03 | Authentication | `NOT_CONFIGURED` | Owner | Enable Supabase Auth, configure `/auth/callback` URLs, set `VOUCHER_SIGNING_SECRET`, and run live `401`/`403` RBAC tests. |
| B-04 | Payments | `NOT_CONFIGURED` | Owner | Register PayOS merchant channel & webhook (`https://<domain>/api/v5/payments/payos/webhook`), pass Sandbox HMAC/replay/amount-mismatch/refund checks before flipping `ENABLE_REAL_PAYMENTS`. |
| B-05 | Email | `NOT_CONFIGURED` | Owner | Verify sending domain SPF/DKIM/DMARC in Resend, set `RESEND_API_KEY` & `EMAIL_FROM`, verify `messageId` persistence for all 10 templates. |
| B-06 | Cron Jobs | `NOT_CONFIGURED` | Owner | Generate `CRON_SECRET` and schedule authenticated calls to `/api/v6/jobs/run`. |
| B-07 | Domain & CORS | `NOT_CONFIGURED` | Owner | Attach custom HTTPS production domain, set exact `ALLOWED_ORIGINS` (no wildcard `*`), and enable `VITE_ENABLE_INDEXING=true` only on Production. |
| B-08 | Observability | `NOT_CONFIGURED` | Owner | Optional/recommended: configure `SENTRY_DSN` and alert routing for HTTP 500 & webhook failures. |
| B-09 | Concurrency & Recovery Drills | `NOT_TESTED` | Owner / QA | Run concurrent DB double-booking load tests and a point-in-time backup restore drill against Staging PostgreSQL. |
| B-10 | Legal Sign-Off | `BLOCKED` | Owner / Legal | All 11 sections in `src/pages/PoliciesPage.tsx` remain `DRAFT` and require business/legal review before commercial activation. |
| B-11 | Optional Features | `OPTIONAL_DISABLED` | Owner | `GEMINI_API_KEY`, `ENABLE_NTRIP_PRO_SYNC`, `ENABLE_MONETARY_REWARDS_REDEMPTION`, `ENABLE_AUTO_AFFILIATE_PAYOUTS`, and consent-aware analytics stay disabled until explicitly approved. |

## Closed Blockers From V7.1.1 → V7.1.2
- **CLOSED:** 147 remaining reported hardcoded Vietnamese lines → **`0` leaked violations across all 82 TSX files** (`check:hardcoded-i18n` now global with no broad allowlist).
- **CLOSED:** Local Playwright Chromium browser E2E (`BLOCKED` in V7.1.1) → **`120/120 PASS`** in real Chromium headless shell v1247 (including Smart Map L1/L2 live providers).
- **CLOSED:** Service Activation Wizard missing `requiredValues`, `whereToObtain`, `whereToConfigure`, and `envSeparation` → added to all 9 service cards.
