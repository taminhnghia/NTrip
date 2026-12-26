# NTrip V7.1.1 — Production Activation Checklist

Status: **Public Demo `GO` (after push) · Commercial Live `NO-GO`**

## Phase A — Push & Verify V7.1.1 Preview / Public Demo
- [ ] Push V7.1.1 to `https://github.com/taminhnghia/NTrip.git`
- [ ] Verify GitHub Actions CI passes all unit/integration suites (36/36), `check:hardcoded-i18n`, and Playwright Chromium specs (`ntrip-map-acceptance.spec.ts`, `ntrip-v710-industries.spec.ts`, `ntrip-v711-booking-acceptance.spec.ts`)
- [ ] Verify live Vercel `/build-meta.json` reports `"version":"7.1.1"` and `/sw.js` reports `ntrip-static-v711`
- [ ] Verify `/api/v5/health` (`200`), `/api/v6/control-center` (`200`), `/api/v6/jobs/run` (`401`), `/api/v5/payments/payos/webhook` (`503`)

## Phase B — One-Time External Service Activation (Owner Session)
- [ ] Configure dedicated NTrip Supabase project (never shared with NTrip Pro)
- [ ] Run migrations `0001`, `0002`, `0004`, `0005`, `0006`, `0007` (skip `0003` dev seed)
- [ ] Enable Supabase Auth callbacks + verify `401`/`403` RBAC tests
- [ ] Configure `VOUCHER_SIGNING_SECRET`, `CRON_SECRET`, `ALLOWED_ORIGINS`
- [ ] Verify Resend domain SPF/DKIM/DMARC & idempotent transactional email delivery
- [ ] Configure `SENTRY_DSN` and alert routing (optional recommended)
- [ ] Register PayOS webhook `https://<domain>/api/v5/payments/payos/webhook` and pass sandbox HMAC/replay/amount-mismatch/refund checks
- [ ] Execute Staging database backup & point-in-time restore drill

## Phase C — Governance & Commercial Pilot Gate
- [ ] Legal & owner sign-off on all 11 draft policy sections at `/policies`
- [ ] Keep `ENABLE_MONETARY_REWARDS_REDEMPTION=false` and `ENABLE_AUTO_AFFILIATE_PAYOUTS=false` until approved
- [ ] Keep `ENABLE_NTRIP_PRO_SYNC=false` for standalone NTrip operation
- [ ] Run closed pilot (`ENABLE_PILOT_MODE=true` with allowlists & caps) before general commercial activation
