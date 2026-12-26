# NTrip V7.1.1 — Remaining Blockers & Honest Boundaries

## 1. Execution Items Pending Outside This Container (`NOT_RUN`)
1. **GitHub Push & CI Re-run:** No `.git` remote exists inside the build container; push V7.1.1 to `taminhnghia/NTrip` and verify CI green.
2. **Vercel V7.1.1 Preview / Production Deploy:** Live Vercel currently serves verified V7.1.0 (`ec07b3a`); deploy V7.1.1 to update `build-meta.json` and `sw.js` (`ntrip-static-v711`).
3. **Playwright Chromium Execution:** Chromium binary is unavailable in this container; execute `ntrip-map-acceptance.spec.ts`, `ntrip-v710-industries.spec.ts`, and `ntrip-v711-booking-acceptance.spec.ts` in GitHub Actions CI.

## 2. Commercial Live Blockers (`COMMERCIAL_DISABLED` — Owner One-Time Session)
1. **`NOT_CONFIGURED` — Supabase PostgreSQL:** Provision dedicated NTrip project, apply migrations `0001, 0002, 0004, 0005, 0006, 0007`, and run concurrency/double-booking tests.
2. **`NOT_CONFIGURED` — Supabase Auth & RBAC:** Configure Auth URLs and live JWT verification.
3. **`NOT_CONFIGURED` — PayOS Live/Sandbox:** Configure merchant keys and verify webhook HMAC/replay/mismatch/refund flows.
4. **`NOT_CONFIGURED` — Resend Email:** Verify DNS SPF/DKIM/DMARC and live email delivery log.
5. **`NOT_CONFIGURED` — Cron Scheduler (`CRON_SECRET`):** Schedule authenticated calls to `/api/v6/jobs/run`.
6. **`NOT_CONFIGURED` — Custom Domain / HTTPS / CORS (`ALLOWED_ORIGINS`):** Attach canonical production domain.
7. **`NOT_TESTED` — Backup & Restore Drill:** Requires live Supabase PostgreSQL.
8. **`BLOCKED` — Legal & Policy Sign-Off:** 11 draft policy sections at `/policies` await business-owner approval.

## 3. Non-Blocking Minor Localization Follow-Ups (`147` reported lines)
- Secondary demo copy inside `src/pages/LocalV2Pages.tsx` (`113` lines) and small fallback strings in `ErrorBoundary.tsx` (`5`), `RelatedModulesSection.tsx` (`13`), `UniversalSearchPage.tsx` (`9`), plus 1–3 minor lines in `TodayPage`, `PassPage`, `DiscoverV4Page`, `CartCheckoutPages`, and `MobileBookingSheet`. All tracked automatically via `npm run check:hardcoded-i18n`.
