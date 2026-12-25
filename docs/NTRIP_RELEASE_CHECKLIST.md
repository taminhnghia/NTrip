# NTrip V5.6 — Release & Go-Live Checklist

## Commercial Pilot Candidate (`V5.6.0`)
- [x] Repository audit complete; 3 P0 defects from SMP13 resolved & regression-tested.
- [x] Isolated environments (`PUBLIC_DEMO`, `DEVELOPMENT`, `STAGING`, `PRODUCTION`) enforced server-side.
- [x] Migrations `0001`–`0004` authored (schema, RLS, GiST overlap constraint, storage buckets, disputes, promotions, fees, atomic webhook RPC).
- [x] 13 Vercel-compatible `/api/v5/*` endpoints (`health`, `auth/session`, `quotes`, `holds`, `orders/checkout`, `payments/payos/create`, `payments/payos/webhook`, `bookings/[id]/cancel`, `admin/reconcile`, `pro/sync`, `notifications/send`, `account/export`, `account/delete`).
- [x] 417/417 automated tests, 1,521 i18n keys × 4 locales, 0 TS errors, 0 vulnerabilities, 0 hardcoded secrets.

## Mandatory Gates Before `V6.0 Commercial Launch`
- [ ] Push `5.6.0` to `main` and confirm green GitHub Actions CI (`smoke`, `desktop`, `mobile`, `deployment_verification`, `release_gate`).
- [ ] Provision independent `ntrip` Supabase projects (`STAGING`, `PRODUCTION`) and apply migrations `0001`, `0002`, `0004`.
- [ ] Configure Vercel env vars per `docs/NTRIP_PRODUCTION_SETUP.md` (keeping `ALLOW_DEMO_DATA=false` in `PRODUCTION`).
- [ ] Execute live PayOS sandbox end-to-end payment, webhook, replay-rejection, cancellation, and reconciliation tests.
- [ ] Execute live Resend email delivery check across `vi`/`en`/`zh`/`ja` templates.
- [ ] Verify rollback drill back to `ca3f4cc` (`5.3.2` `PUBLIC_DEMO`) and `ENABLE_REAL_PAYMENTS=false` kill switch.
