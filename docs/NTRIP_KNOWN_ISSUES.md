# NTrip V5.6 — Known Issues & Blockers

## External Blockers (Preventing `V6.0 Commercial Launch`)
1. **Supabase Live Project Not Provisioned (`BLOCKED`)**: Migrations `0001`–`0004` and `server/lib/supabaseDb.ts` are implemented and unit-tested, but live execution awaits an independent Supabase project and Vercel env configuration.
2. **PayOS Merchant Credentials Unset (`BLOCKED`)**: Live VietQR link creation and webhook round-trips await `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, and `PAYOS_CHECKSUM_KEY`.
3. **Resend / Sentry / Google Maps Credentials Unset (`BLOCKED`)**: All adapters fail gracefully (`FALLBACK_LOGGED`, `DISABLED`, offline `DemoMapProvider` + `geoService.ts`).
4. **No Local Chromium / `.git` Remote (`BLOCKED`)**: Push `5.6.0` externally so GitHub Actions executes Playwright browser E2E (`smoke`, `desktop`, `mobile`).

## Resolved in `V5.6.0`
- Fixed P0 PayOS webhook self-comparison (`body.data.amount` → PostgreSQL `ntrip_payments` lookup).
- Fixed P0 NTrip Pro HMAC verification (`JSON.stringify(body)` → raw UTF-8 request body).
- Fixed P0 checkout voucher signing and auth guards on `quotes`, `holds`, and `checkout`.
- Expanded email templates from 8 to 10 (`service_voucher`, `customer_support`).
