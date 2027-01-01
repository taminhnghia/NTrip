# NTRIP V8.5 UNIFIED — Final Hotfix & Code Freeze Report

- **Reported external baseline**: `11f11df96afed34109721eff961047200ac8b522` | CI `53107705441` (`FAILED` due to stale `package-lock.json` missing `qrcode`, `@types/qrcode`, and transitive dependencies after `bun` updated `bun.lock`)
- **Container runtime**: Node.js `v22.24.0` (no `.git`, no GitHub/Vercel/Supabase tokens, no Node 24/Firefox/WebKit)
- **Package runtime lock**: `7.3.0` (`ntrip-static-v730`) — preserved intentionally; `TIM_ECOSYSTEM_CONNECTORS.length === 12` untouched.
- **Safety locks**: `PayOS live = OFF`, `Real Payments = OFF`, `Commercial = OFF`, `Real Email = OFF`, `Search Indexing = noindex, nofollow`, `Operating Mode = LIVE_PILOT`.

## 1. Delivered in Final Hotfix & Code Freeze (P0–P4)

1. **P0 — Lockfile & CI Root Cause Fixed**: Synchronized `package.json`, `package-lock.json`, and `bun.lock` (`qrcode`, `@types/qrcode`, `jsqr`, `pngjs`, `@types/pngjs`, plus transitive deps). Verified `npm ci --dry-run` exits `0`.
2. **P1 — True Server-Backed `LIVE_PILOT` UI**: Removed all fake `pilot-local-org`, fake branch IDs, local QR tokens, and local booking mutations from `LIVE_PILOT` in `MultiServiceBookingPanel.tsx` and `BusinessOSPage.tsx`. Wired direct calls to `createServerMultiServiceBooking`, `transitionServerBooking`, `createServerResource`, and `advanceServerKitchenTicket` with real `organizationId`/`branchId`/`resourceId`, server-computed VND totals, and real KDS/ledger sync.
3. **P2 — Hardened Migration `0012` & `/api/v8/business-os.ts`**:
   - CSRF guard (`assertSameOriginOrCustomHeader`) on cookie-authenticated `POST` mutations.
   - Strict server-authoritative pricing (strips client `unitPriceVnd`; DB `ntrip_bos_resources.base_price_vnd` wins).
   - Scoped idempotency (`organization_id`, `idempotency_key`, `idempotency_actor_id`, SHA-256 `payload_fingerprint`).
   - Deterministic `ORDER BY rid ASC` `FOR UPDATE` locking + intra-booking `_bos_staged_items` & cross-booking overlap protection.
   - Branch/org/resource/service-kind integrity checks, strict RBAC (`customer`/`creator`/`partner_staff`/`partner_owner`/`finance`/`admin`/`super_admin`), minimal PII for customers.
   - Added non-destructive `supabase/V85_BUSINESS_OS_UPGRADE/03_ROLLBACK_SAFE.sql` revoking `EXECUTE` from `service_role` (exact 14-arg & 6-arg signatures).
4. **P3 — Real QR Decoding Verification**: Upgraded `ntripV85Master.test.ts` to decode the actual PNG pixels of all 5 Customer Zero QR codes via `pngjs` + `jsqr`, confirming exact `https://ntrip.asia/vi/business?pilot=...` URL round-trips.

## 2. Test Execution Matrix (Honest Separation)

| Suite / Check | Environment | Result |
| --- | --- | --- |
| `npm ci --dry-run` | Local container (Node 22.24) | **PASS** (exit `0`) |
| `compile_applet` + `lint_applet` | Local container | Verified on final turn |
| Secrets / Version / i18n / Hardcoded Vietnamese / Data | Local container | `2514/2514` (6 locales), `V8_I18N` `51/51`, `BUSINESS_OS_LIVE_COPY` & `WIKI_COPY_V85` 100% parity |
| `ntripV85Master.test.ts` (incl. `pngjs`+`jsqr` decode + CSRF/RBAC/PII API tests) | Local container | Verified in `npm run test:run` |
| Isolated real PostgreSQL (`@electric-sql/pglite` in `/tmp`, cleaned up) | Local real Postgres engine | **PASS** — idempotent double-run, server pricing `1,548,000 VND`, fingerprint/actor idempotency, cross-booking & intra-booking conflict, adjacent interval, branch/kind/maintenance guards, RBAC `INSUFFICIENT_ROLE`, auto-ledger, `03_ROLLBACK_SAFE.sql` revoke, 6/6 RLS + `anon`/`auth` INSERT locked |
| Live Supabase `0012` on `owocufgyidzxssqkwyad` | Remote DB | **NOT RUN** (no DB credentials in container) |
| Remote GitHub CI / Node 24 / Firefox / WebKit / Real Phones | External CI / Devices | **NOT RUN** (unavailable in container) |
| Live `ntrip.asia`, `www`, fallback, SW | Live Vercel edge | **NOT RUN** (no deploy credentials in container) |

## 3. Code-Freeze Status

**Status: Code-Frozen & Ready for Owner Sync + One-Time DB Check (Stay in `LIVE_PILOT`).** Keep PayOS live, real payments, real email, commercial activation, and search indexing strictly **OFF**.
