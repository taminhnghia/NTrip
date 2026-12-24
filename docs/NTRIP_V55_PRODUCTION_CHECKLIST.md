# NTrip V5.5 — Production Activation & Rollback Checklist

Do **NOT** flip `ENABLE_REAL_PAYMENTS=true` or `NTRIP_ENV=PRODUCTION` until every gate below is checked:

- [x] `V5.3.2 PUBLIC_DEMO` verified `STABLE` on commit `ca3f4cc` / GitHub Actions Run `51616666663` (6/6 jobs PASS).
- [x] Independent `ntrip_*` Supabase SQL migrations (`0001`, `0002`, `0003`) authored with RLS, GiST overlap constraint, and append-only triggers.
- [x] Server-authoritative `/api/v5/*` routes, PayOS HMAC adapter, append-only hash-chained ledger, and secret scanner implemented & unit-tested (407/407 PASS).
- [x] `npm audit` = 0 vulnerabilities; `npm run check:secrets` = 0 findings.
- [ ] Provision independent `ntrip` Supabase PostgreSQL project (`STAGING` then `PRODUCTION`) and apply migrations `0001` & `0002` (never `0003` on prod).
- [ ] Wire `/api/v5/*` database adapters from contract mode to live Supabase PostgreSQL pool/RPC calls (`ntrip_create_hold_atomic`, `ntrip_payments` lookup in PayOS webhook).
- [ ] Configure `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `VOUCHER_SIGNING_SECRET`, `RESEND_API_KEY`, and `PAYOS_*` in Vercel Project Settings (Production & Staging separately).
- [ ] Run end-to-end PayOS sandbox test (link creation, QR payment, webhook signature verification, duplicate replay rejection, refund/cancellation reconciliation).
- [ ] Push `5.5.0` to `main` and confirm green GitHub Actions CI (`smoke`, `desktop`, `mobile`, `deployment_verification`, `release_gate`).
- [ ] Verify rollback procedure: instant Vercel deployment promote back to `ca3f4cc` (`5.3.2` `PUBLIC_DEMO`) and flip `ENABLE_REAL_PAYMENTS=false` emergency kill switch.
