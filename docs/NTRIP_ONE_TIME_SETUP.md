# NTRIP V8.5 UNIFIED — One-Time Setup & Final Handoff

Do **not** re-run `0001`–`0011`. Keep **commercial**, **PayOS live**, **real payments**, **real email**, and **search indexing (`noindex, nofollow`)** **OFF**.

1. **Push Final Booking Closure changes** to `https://github.com/taminhnghia/NTrip` (existing branch/PR; no duplicate PR) and confirm CI passes across Node 22/24, build, security, and all regression suites.
2. **Verify checksums** before any DB execution:
   `sha256sum -c supabase/V85_BUSINESS_OS_UPGRADE/SHA256SUMS.txt`
   (`0012_ntrip_v85_business_os_transactions.sql`: `1f3fd255ace14ddffdef0ef7df0aec03e26b95dd951ae82878f899c47eeae0ec`)
3. **Optional staging multi-connection race test** (disposable staging DB only, never Production):
   `DATABASE_URL="postgres://..." node supabase/V85_BUSINESS_OS_UPGRADE/04_CONCURRENCY_TEST.mjs`
4. **Supabase Production (`owocufgyidzxssqkwyad`) — when Owner approves**:
   - Run read-only `supabase/V85_BUSINESS_OS_UPGRADE/01_PREFLIGHT_CHECK.sql`.
   - Execute `supabase/migrations/0012_ntrip_v85_business_os_transactions.sql` (transactional, idempotent, zero drops).
   - Run read-only `supabase/V85_BUSINESS_OS_UPGRADE/02_ACCEPTANCE_CHECK.sql` and verify 6/6 RLS, 3/3 `service_role`-only RPCs, and mandatory time-window `CHECK` constraints on `ntrip_bos_booking_items`.
5. **Non-destructive rollback**: `supabase/V85_BUSINESS_OS_UPGRADE/03_ROLLBACK_SAFE.sql` (revokes `EXECUTE` on all 3 RPCs; zero table drops).
