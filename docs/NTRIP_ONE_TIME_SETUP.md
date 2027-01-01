# NTRIP V8.5 UNIFIED — One-Time Setup Checklist

No existing credentials or projects need to be recreated. Keep **PayOS**, **real payments**, **commercial activation**, and **indexing (`noindex, nofollow`)** **OFF** until Owner sign-off.

## 1. Supabase (`owocufgyidzxssqkwyad`)

1. Open **SQL Editor** in the existing project `owocufgyidzxssqkwyad`.
2. Take a schema backup snapshot (or verify the existing backup).
3. Run `supabase/USER_PROFILE_SYNC_UPGRADE/01_AUTO_PROFILE_SYNC.sql`.
4. Run `supabase/USER_PROFILE_SYNC_UPGRADE/02_ACCEPTANCE_CHECK.sql` (read-only) and verify:
   - `taminhnghia.com@gmail.com` retains `super_admin` in both `auth.users.raw_app_meta_data` and `public.ntrip_users`.
   - RLS remains enabled across all tables.
5. Confirm Google OAuth callback URL includes `https://ntrip.asia/auth/callback` (and locale callbacks if used).

## 2. Vercel (`https://ntrip.asia`)

Keep all previously configured variables intact. Verify the **presence** (never commit values) of the keys listed below:

| Variable Name | Layer | Purpose |
| --- | --- | --- |
| `VITE_APP_MODE` | Client | `LIVE_PILOT` |
| `VITE_ALLOW_DEMO_DATA` | Client | `false` in Production |
| `VITE_SUPABASE_URL` | Client & Server | `https://owocufgyidzxssqkwyad.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Client | Public anon key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Authoritative `ntrip_users` RBAC lookup |
| `NTRIP_INTEGRATION_HMAC_SECRET` | Server only | HMAC v1.2.0 webhook verification & replay protection |
| `RESEND_API_KEY` | Server only | Optional transactional email (when approved) |
| `PAYOS_CLIENT_ID` / `PAYOS_API_KEY` / `PAYOS_CHECKSUM_KEY` | Server only | **Leave OFF / Sandbox only** until commercial approval |

## 3. Post-Sync Smoke Test (Owner)

1. Push/merge updated branch into `https://github.com/taminhnghia/NTrip` and verify all GitHub Actions jobs pass (including Node 24 `npm ci` and deployment metadata).
2. Sign in on `https://ntrip.asia` → reload page → confirm `super_admin` session persists cleanly.
3. Switch across **NTrip Travel**, **NTrip Business**, **NTrip Creator**, and **NTrip Admin** using one account.
4. Test switching all 6 languages (`vi`, `en`, `zh-CN`, `ja-JP`, `ko-KR`, `es-419`) and 8 currencies from the global header, then inspect `/business`, `/unified`, `/wiki`, and `/map`.
