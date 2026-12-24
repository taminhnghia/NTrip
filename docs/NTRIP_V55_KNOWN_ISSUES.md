# NTrip V5.5 — Known Issues & External Blockers

## External Credential Blockers (Commercial Activation `BLOCKED`)
1. **Supabase Project Not Provisioned**: Migrations `0001`–`0003` and `server/lib/auth.ts` are ready and tested locally, but live database execution and DB-backed webhook/order persistence require provisioning an independent Supabase project and wiring live PostgreSQL queries inside `/api/v5/*`.
2. **PayOS Credentials Unavailable**: `server/lib/payos.ts` passes HMAC, tamper, mismatch, and idempotency tests using safe test fixtures; live sandbox/production link creation and webhooks remain `BLOCKED`.
3. **Email Provider Credentials Unavailable**: `server/lib/email.ts` safely returns `FALLBACK_LOGGED` until `RESEND_API_KEY` / `EMAIL_API_KEY` is configured.
4. **Remote Push & Local Chromium**: Workspace has no `.git` remote and no local Chromium binary; `5.5.0` E2E browser checks run in GitHub Actions after push (baseline `5.3.2` / `ca3f4cc` already passed all 6/6 CI jobs in Run `51616666663`).

## Intentional Safe Defaults
- `PUBLIC_DEMO` remains active with `noindex, nofollow` (`robots.txt` + `<meta name="robots">`) and all 9 `ENABLE_REAL_* === false`.
- Optional NTrip Pro interoperability (`ENABLE_NTRIP_PRO_SYNC`) remains disabled by default.
- Navi AI runs offline with deterministic rule-based catalog guidance and never executes bookings without explicit user confirmation.
