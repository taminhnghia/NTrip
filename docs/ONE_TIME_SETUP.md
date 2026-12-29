# NTRIP V8.0 UNIFIED — CONSOLIDATED ONE-TIME SETUP & OWNER APPROVAL PACKAGE

> **Bảo mật tuyệt đối**: Không bao giờ dán giá trị bí mật vào chat hoặc commit lên Git. Nhập trực tiếp trên bảng điều khiển Supabase / Vercel / PayOS.

## 1. Nhận diện hệ thống & Trạng thái Live đã xác minh
- **Repository chính**: `https://github.com/taminhnghia/NTrip` (remote `main`: `42cfdb101114399aa269a7728c8595b6c852adab`, CI trước đó: `52520256477`)
- **Supabase Project**: `owocufgyidzxssqkwyad` (KHÔNG tạo database mới; KHÔNG tự chạy migration trên live nếu chưa có TIM phê duyệt)
- **Vercel Production aliases (cùng 1 bản deploy `commit: 42cfdb1`, `version: 7.3.0`, `environment: PRODUCTION`)**:
  - `https://ntrip.asia` (tên miền thương mại chính thức)
  - `https://www.ntrip.asia` (alias www)
  - `https://ntrip-virid.vercel.app` (alias fallback hiện hữu)
- **Trạng thái kiểm chứng trực tiếp (`/api/v5/health` & `/api/v8/platform-status`)**:
  - `supabaseDatabase: true`, `supabaseAuth: true`, `replayProtectionMode: "supabase_durable"`, `allowDemoData: false`, `validationErrorCodes: []`
  - `indexingEnabled: false`, `<meta name="robots" content="noindex, nofollow" />`, `robots.txt` = `Disallow: /`
  - `commercialActivated: false`, `payosPayments: false`, `realPaymentsEnabled: false`, `realEmailEnabled: false`
  - **Cần cấu hình bổ sung**: `integrationHmacConfigured: false` (chưa đặt `NTRIP_INTEGRATION_HMAC_SECRET` trên Vercel)

---

## 2. Supabase (`owocufgyidzxssqkwyad`) — Đối soát & Migration `0008 → 0011`
1. **Sao lưu (Backup)**: Tạo snapshot thủ công trong *Supabase → Database → Backups* trước mọi thao tác.
2. **Kiểm tra chỉ đọc (Read-only)**: Chạy `supabase/MIGRATION_RECONCILIATION_0008_0011.sql` để xác minh bảng `ntrip_*`, RPC `ntrip_record_integration_webhook_atomic`, quyền thực thi (`anon`/`authenticated` = `false`, `service_role` = `true`), index `idx_ntrip_inbox_received_at`, RLS và `storage.buckets`.
3. **Thứ tự áp dụng (chỉ sau khi TIM duyệt)**:
   - `0008_ntrip_v730_auth_rbac_rpc_hardening.sql` (bắt buộc — khóa RBAC & RPC)
   - `0009_ntrip_v732_open_map_postgis_optional.sql` (tùy chọn — chỉ chạy khi extension `postgis` khả dụng)
   - `0010_ntrip_v80_unified_foundation.sql` (cộng thêm không phá hủy — 5 bảng `ntrip_*` + RLS)
   - `0011_ntrip_v80_hardening_replay_and_isolation.sql` (cộng thêm — index & RPC replay atomic `service_role`)
4. **Rollback**: Toàn bộ `0010`/`0011` là cộng thêm (`CREATE IF NOT EXISTS`, không có `DROP TABLE`). Nếu cần hoàn tác, giữ `ENABLE_REAL_PAYMENTS=false`, `ENABLE_NTRIP_PRO_SYNC=false` và khôi phục từ backup bước 1.

---

## 3. Vercel Production — Biến môi trường (chỉ nêu tên, không kèm giá trị)
- **Đồng bộ chế độ Frontend / Backend**:
  - `NTRIP_ENV=PRODUCTION`
  - `VITE_APP_MODE=PRODUCTION`
  - `ALLOW_DEMO_DATA=false`
  - `VITE_ALLOW_DEMO_DATA=false`
  - `VITE_DATA_MODE=live`
- **Tên miền, Origin & Khóa an toàn Pre-Launch**:
  - `NTRIP_OFFICIAL_DOMAIN=https://ntrip.asia`
  - `ALLOWED_ORIGINS=https://ntrip.asia,https://www.ntrip.asia,https://ntrip-virid.vercel.app`
  - `VITE_ENABLE_INDEXING=false` (giữ `noindex, nofollow` & `robots.txt Disallow: /`)
  - `ENABLE_REAL_AUTH=true`, `ENABLE_REAL_DATABASE=true`
  - `ENABLE_REAL_PAYMENTS=false`, `ENABLE_REAL_EMAIL=false`
  - `ENABLE_MONETARY_REWARDS_REDEMPTION=false`, `ENABLE_AUTO_AFFILIATE_PAYOUTS=false`
  - `EMAIL_FROM=no-reply@ntrip.asia`
- **Secrets (Server-only, KHÔNG đặt tiền tố `VITE_`)**:
  - `SUPABASE_URL`
  - `SUPABASE_ANON_KEY` (cùng cặp public với `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`)
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `VOUCHER_SIGNING_SECRET` (tạo bằng `openssl rand -hex 32`)
- **Kiểm tra sau khi deploy**: CI `deployment_verification` sẽ tự đối chiếu chéo `build-meta.json` (`app`, `version`, `commit`, `environment`, `builtAt`), `/api/v5/health`, `/api/v8/platform-status` và `<meta name="robots" content="noindex, nofollow" />`.

---

## 4. HMAC-SHA256 v1.2.0 (`/api/v8/integration/v1-2`)
- **Secret cần thêm trên Vercel (Server-only)**: `NTRIP_INTEGRATION_HMAC_SECRET` (tạo bằng `openssl rand -hex 32`; hiện tại live đang báo `integrationHmacConfigured: false`).
- **Quy tắc ký 7 trường (nối bằng `.`)**:
  `timestampEpochSec.nonce.eventId.sourceSystem.idempotencyKey.tenantId.canonicalJsonPayload`
- **Bảo vệ chống replay**: Cửa sổ thời gian `±300s`, so sánh chữ ký `crypto.timingSafeEqual`, lưu nguyên tử qua RPC `ntrip_record_integration_webhook_atomic` (`supabase_durable`). Fail-closed `503` khi thiếu secret hoặc DB lỗi.

---

## 5. PayOS (Hiện hữu — GIỮ TẮT `ENABLE_REAL_PAYMENTS=false` cho đến khi TIM duyệt mở thương mại)
- **Biến môi trường (Server-only, lấy từ `https://my.payos.vn`)**:
  - `PAYOS_CLIENT_ID`
  - `PAYOS_API_KEY`
  - `PAYOS_CHECKSUM_KEY` (xác minh chữ ký webhook HMAC-SHA256)
  - `PAYOS_API_ENDPOINT=https://api-merchant.payos.vn` (tùy chọn mặc định)
- **Webhook URL đăng ký trên PayOS**: `https://ntrip.asia/api/v5/payments/payos/webhook`
- **Điều kiện trước khi bật thanh toán thật**: Đã kiểm chứng đủ 3 khóa trên staging, xác minh webhook idempotency + hoàn tiền + đối soát, và có phê duyệt bằng văn bản từ TIM.

---

## 6. Quy trình Push & Kiểm chứng CI (không commit thẳng `main`, không tạo PR trùng)
1. Áp bản vá từ workspace lên **1 nhánh hardening duy nhất** (ví dụ `feat/ntrip-v8-grand-final-hardening`), mở hoặc cập nhật **1 PR duy nhất** (không đụng PR #1).
2. Xác minh toàn bộ **9 job CI** trong `.github/workflows/ci-e2e.yml` đều xanh:
   - `static_and_unit` (gồm `check-i18n-six.ts --strict-six` & `check:hardcoded-i18n`)
   - `node24_compat` (Node 24 + `npm ci` + `lint` + `test:run`) — nay đã được đưa vào `release_gate` bắt buộc
   - `browser_smoke`, `browser_desktop`, `browser_mobile`, `browser_map`, `browser_map_live`
   - `deployment_verification` (strict SHA trên `main`, kiểm tra `build-meta.json` + `/api/v5/health` + `/api/v8/platform-status` + `noindex, nofollow`)
   - `release_gate`
