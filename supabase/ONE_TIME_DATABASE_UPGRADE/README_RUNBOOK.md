# NTRIP V8.0 UNIFIED — `ONE_TIME_DATABASE_UPGRADE` RUNBOOK

> **Trạng thái**: Sẵn sàng trình **TIM phê duyệt** trước khi áp dụng lên Production. **KHÔNG** tạo Supabase mới, **KHÔNG** reset DB, **KHÔNG** xóa dữ liệu, **KHÔNG** tự động mở quyền truy cập.

## 1. Phân tích hiện trạng Production (`owocufgyidzxssqkwyad`)
- **URL dự án**: `https://owocufgyidzxssqkwyad.supabase.co`
- **Số bảng hiện hữu**: **54 bảng** = đúng tổng `0001` (30) + `0004` (5) + `0005` (15) + `0006` (4), tất cả đang bật RLS.
- **Số hàm nghiệp vụ hiện hữu**: **21 hàm** = đúng tổng `0001`–`0007`.
- **Vì sao thiếu `supabase_migrations.schema_migrations` (`42P01`)**: Cơ sở dữ liệu đã được khởi tạo/áp dụng schema thủ công trước đó. **Tuyệt đối không giả định `0001–0007` chưa chạy.**
- **Hai xung đột quan trọng đã phát hiện & xử lý trong gói này**:
  1. `0010` trùng tên bảng `public.ntrip_organizations` và `public.ntrip_branches` vốn đã tồn tại từ `0001` với cấu trúc khác. Chạy `0010` nguyên bản sẽ lỗi `column "data_provenance" does not exist`. File `02_ONE_TIME_UPGRADE_TRANSACTIONAL.sql` chuyển sang `ALTER TABLE ... ADD COLUMN IF NOT EXISTS` bảo toàn 100% dữ liệu & ràng buộc `0001`, và chỉ tạo mới **3 bảng thực sự còn thiếu** (`ntrip_business_templates`, `ntrip_integration_outbox`, `ntrip_integration_inbox`) → tổng **57 bảng**.
  2. `0008` tham chiếu sai tên `ntrip_reward_points_ledger` thay vì bảng thực tế **`ntrip_rewards_ledger`** (từ `0005`). File `02` sửa đúng tên bảng và đồng bộ lại `REVOKE`/`GRANT` chỉ cho `service_role` trên toàn bộ các RPC đặc quyền + `ntrip_record_integration_webhook_atomic` (`SET search_path = public, pg_temp`).
- **PostGIS**: Chưa cài đặt — được bỏ qua an toàn (ứng dụng dùng fallback Haversine không tốn phí).

## 2. Sao lưu & Phục hồi (Bắt buộc trước khi chạy)
### Sao lưu
1. Vào **Supabase Dashboard → `owocufgyidzxssqkwyad` → Database → Backups**.
2. Tạo **Manual Backup / Snapshot** (hoặc xác nhận điểm **PITR** gần nhất nếu gói hiện tại bật PITR) và ghi lại mốc thời gian UTC.
3. Chạy `01_READONLY_COMPATIBILITY_CHECK.sql` và lưu lại kết quả **mục 10 (row count baseline)** để đối chiếu sau nâng cấp.
4. *(Tùy chọn bổ sung)* Từ máy quản trị có `pg_dump` (không lưu mật khẩu vào Git):
   ```bash
   pg_dump "$SUPABASE_DB_URL" --schema=public --format=custom --file="ntrip_prod_backup_$(date -u +%Y%m%dT%H%M%SZ).dump"
   ```

### Phục hồi / Rollback
- Toàn bộ `02_ONE_TIME_UPGRADE_TRANSACTIONAL.sql` nằm trong **một transaction `BEGIN ... COMMIT` duy nhất** kèm bước tự kiểm tra ở mục 6: nếu có bất kỳ lỗi hoặc điều kiện nào sai, PostgreSQL **tự động `ROLLBACK` toàn bộ** (không để lại trạng thái dở dang).
- Nếu cần hoàn tác sau khi đã `COMMIT`:
  1. Giữ nguyên `ENABLE_REAL_PAYMENTS=false`, `ENABLE_REAL_EMAIL=false`, `ENABLE_NTRIP_PRO_SYNC=false`, PayOS OFF.
  2. Khôi phục từ snapshot/backup bước 1 trong Supabase Dashboard (hoặc `pg_restore` vào DB đã được TIM duyệt phục hồi). Lưu ý gói nâng cấp không chứa bất kỳ lệnh `DROP`/`DELETE`/`TRUNCATE` nào nên dữ liệu cũ không bị thay đổi.

## 3. Thứ tự thực thi chính xác (chỉ sau khi TIM phê duyệt)
1. **Bước 1 — Kiểm tra chỉ đọc**: Chạy `supabase/ONE_TIME_DATABASE_UPGRADE/01_READONLY_COMPATIBILITY_CHECK.sql` trên Supabase SQL Editor. Xác nhận `public_tables_without_rls = 0` và lưu baseline row counts.
2. **Bước 2 — Sao lưu**: Xác nhận hoàn tất backup theo mục 2.
3. **Bước 3 — Chạy nâng cấp tổng hợp**: Chạy nguyên file `supabase/ONE_TIME_DATABASE_UPGRADE/02_ONE_TIME_UPGRADE_TRANSACTIONAL.sql`. Kết thúc phải thấy thông báo `ONE_TIME_DATABASE_UPGRADE assertions passed. Committing transaction.` và không có lỗi.
4. **Bước 4 — Nghiệm thu chỉ đọc**: Chạy `supabase/ONE_TIME_DATABASE_UPGRADE/03_POST_UPGRADE_ACCEPTANCE.sql`. Kiểm tra:
   - `public_table_count = 57`, `public_tables_without_rls = 0`.
   - Cả 5 bảng V8 có `rls_enabled = true`; 3 bảng mới có `anon_select = false`, `auth_select = false`.
   - Đủ 7 cột mở rộng trên `ntrip_organizations` (4) và `ntrip_branches` (3) + các index (`idx_ntrip_inbox_received_at`, `idx_ntrip_outbox_status`, `idx_ntrip_orgs_provenance`, `idx_ntrip_branches_org`, `idx_ntrip_branches_org_code`, `idx_ntrip_branches_provenance`).
   - `ntrip_record_integration_webhook_atomic` và toàn bộ RPC đặc quyền có `anon_exec = false`, `auth_exec = false`, `service_role_exec = true`.
   - Row count các bảng cũ khớp chính xác với Bước 1.
   - *(Tùy chọn)* Bỏ comment khối `BEGIN; ... ROLLBACK;` ở cuối file `03` để thử accept lần 1, chặn trùng `idempotency_key`, chặn replay `nonce` mà không để lại dòng dữ liệu thử nào.

## 4. Cấu hình Vercel HMAC còn thiếu (bước sau nâng cấp DB)
Hiện tại trên live `https://ntrip.asia/api/v8/platform-status` đang báo `integrationHmacConfigured: false`, `replayProtectionMode: "supabase_durable"`.

1. Tạo khóa ngẫu nhiên 256-bit trên máy cá nhân (**không dán vào chat/Git**):
   ```bash
   openssl rand -hex 32
   ```
2. Vào **Vercel Dashboard → Project `NTrip` → Settings → Environment Variables**:
   - **Key**: `NTRIP_INTEGRATION_HMAC_SECRET`
   - **Value**: chuỗi 64 ký tự hex vừa tạo
   - **Environment**: `Production` (và `Preview` nếu kiểm thử staging; **KHÔNG** thêm tiền tố `VITE_`)
3. **Giữ nguyên toàn bộ khóa an toàn**:
   - `ENABLE_REAL_PAYMENTS=false`
   - `ENABLE_REAL_EMAIL=false`
   - `ENABLE_MONETARY_REWARDS_REDEMPTION=false`
   - `ENABLE_AUTO_AFFILIATE_PAYOUTS=false`
   - `VITE_ENABLE_INDEXING=false` (giữ `noindex, nofollow` & `robots.txt Disallow: /`)
   - PayOS giữ **OFF** (không bật thanh toán thật khi chưa có phê duyệt thương mại).
4. **Redeploy** Production (hoặc đợi push kế tiếp) rồi kiểm tra:
   - `GET https://ntrip.asia/api/v8/platform-status` → `capabilities.integrationHmacConfigured: true`, `commercialActivated: false`, `indexingEnabled: false`, `capabilities.realPaymentsEnabled: false`.
   - `GET https://ntrip.asia/api/v5/health` → `status: "ok"`, `environment: "PRODUCTION"`, `allowDemoData: false`, `payosPayments: false`, `validationErrorCodes: []`.
5. **Quy ước ký HMAC-SHA256 v1.2.0** (gửi vào `POST https://ntrip.asia/api/v8/integration/v1-2`):
   - Chuỗi ký nối bằng `.`: `timestampEpochSec.nonce.eventId.sourceSystem.idempotencyKey.tenantId.canonicalJsonPayload`
   - Cửa sổ hợp lệ: `±300s`; so sánh `crypto.timingSafeEqual`; chống replay bền vững qua `public.ntrip_record_integration_webhook_atomic`.
