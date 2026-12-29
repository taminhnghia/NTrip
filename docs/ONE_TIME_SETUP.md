# NTRIP V8.0 UNIFIED — CONSOLIDATED ONE-TIME SETUP & OWNER APPROVAL PACKAGE

> Không bao giờ dán khóa bí mật vào chat hoặc commit lên Git. Nhập trực tiếp trên bảng điều khiển dịch vụ.

## 1. Nhận diện dự án & Tên miền
- **Repository chính**: `https://github.com/taminhnghia/NTrip` (remote `main`: `6541262669138c40a9ed2c11b59e66e04ca2b9ec`)
- **Supabase Project**: `owocufgyidzxssqkwyad` (KHÔNG tạo database mới; KHÔNG tự chạy migration trên live nếu chưa duyệt)
- **Tên miền thương mại chính thức**: `https://ntrip.asia` (alias: `https://www.ntrip.asia`)
- **Pilot fallback hiện hữu**: `https://ntrip-virid.vercel.app`
- **SEO & Thanh toán**: Giữ `noindex, nofollow`, `ENABLE_REAL_PAYMENTS=false`, `ENABLE_REAL_EMAIL=false` trong suốt giai đoạn kiểm thử.

## 2. Thứ tự đối soát & chạy Migration an toàn (0008 → 0011)
1. **Sao lưu (Backup)**: Tạo snapshot thủ công trong Supabase → *Database → Backups* trước mọi thay đổi.
2. **Kiểm tra chỉ đọc (Read-only)**: Chạy `supabase/MIGRATION_RECONCILIATION_0008_0011.sql` để xem bảng `ntrip_*`, RPC `ntrip_record_integration_webhook_atomic`, quyền thực thi (`anon`/`authenticated` phải `false`, `service_role` phải `true`), index `idx_ntrip_inbox_received_at`, RLS và Storage buckets.
3. **Thứ tự áp dụng (chỉ sau khi TIM phê duyệt)**:
   - `0008_ntrip_v730_auth_rbac_rpc_hardening.sql` (bắt buộc — khóa RBAC & RPC)
   - `0009_ntrip_v732_open_map_postgis_optional.sql` (tùy chọn — chỉ chạy khi có `postgis`)
   - `0010_ntrip_v80_unified_foundation.sql` (cộng thêm không phá hủy — 5 bảng `ntrip_*` + RLS)
   - `0011_ntrip_v80_hardening_replay_and_isolation.sql` (cộng thêm — index & RPC replay atomic `service_role`)
4. **Phục hồi (Recovery)**: Toàn bộ `0010`/`0011` là cộng thêm (`CREATE IF NOT EXISTS`, không có `DROP TABLE`). Nếu cần rollback, khóa `ENABLE_REAL_PAYMENTS=false`, `ENABLE_NTRIP_PRO_SYNC=false` và khôi phục từ backup snapshot bước 1.

## 3. Biến môi trường cần cấu hình (chỉ nêu tên — không chứa giá trị bí mật)
- **Frontend & Backend đồng bộ**: `NTRIP_ENV=PRODUCTION`, `VITE_APP_MODE=PRODUCTION`, `ALLOW_DEMO_DATA=false`, `VITE_ALLOW_DEMO_DATA=false`, `VITE_DATA_MODE=live`
- **Tính năng & Khóa an toàn**: `ENABLE_REAL_AUTH=true`, `ENABLE_REAL_DATABASE=true`, `ENABLE_REAL_PAYMENTS=false`, `ENABLE_REAL_EMAIL=false`, `ENABLE_MONETARY_REWARDS_REDEMPTION=false`, `ENABLE_AUTO_AFFILIATE_PAYOUTS=false`
- **Tên miền & Email**: `NTRIP_OFFICIAL_DOMAIN=https://ntrip.asia`, `ALLOWED_ORIGINS=https://ntrip.asia,https://www.ntrip.asia,https://ntrip-virid.vercel.app`, `EMAIL_FROM=no-reply@ntrip.asia`
- **Secrets (Backend only)**: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `VOUCHER_SIGNING_SECRET`, `NTRIP_INTEGRATION_HMAC_SECRET`
- **HMAC-SHA256 Signing Envelope (`/api/v8/integration/v1-2`)**: Ký nối bằng `.` theo đúng thứ tự: `timestampEpochSec.nonce.eventId.sourceSystem.idempotencyKey.tenantId.canonicalJsonPayload`.

## 4. Các thao tác GitHub / CI còn lại
- Vì `/app/applet` không có `.git` và token GitHub, chủ sở hữu push thay đổi lên **1 nhánh riêng** (`feat/ntrip-v8-grand-final-hardening`), mở **1 PR duy nhất** (không commit thẳng `main`, không đụng PR #1), sau đó xác minh CI gồm cả `node24_compat`, `check-i18n-six.ts`, và `deployment_verification`.
