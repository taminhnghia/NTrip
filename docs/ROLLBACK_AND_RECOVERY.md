# NTRIP V8.0 UNIFIED — ROLLBACK & RECOVERY PROCEDURE

## 1. Kill-Switch tức thì (không mất dữ liệu)
- Nếu phát hiện bất thường sau khi kích hoạt thanh toán thật: đặt ngay `ENABLE_REAL_PAYMENTS=false` trên Vercel Environment Variables và redeploy.
- Toàn bộ API `/api/v5/payments/payos/*` sẽ tự động fail-closed với HTTP `503`.

## 2. Rollback ứng dụng
- Vào **Vercel → Deployments**, chọn bản ổn định trước đó và nhấn **Promote to Production**.
- Kiểm tra nhanh: `/build-meta.json`, `/api/v5/health`, `/api/v8/platform-status`.

## 3. Khôi phục cơ sở dữ liệu
- Migration `0010_ntrip_v80_unified_foundation.sql` là cộng thêm không phá hủy (chỉ tạo bảng `ntrip_*` mới, không xóa/sửa 54 bảng cũ).
- Luôn khôi phục từ Supabase backup snapshot đã tạo trước khi chạy `0008`/`0010` nếu xảy ra lỗi dữ liệu.
- Không bao giờ xóa bảng Production hoặc chạy lệnh reset dữ liệu hàng loạt trên môi trường live.
