# NTRIP V9.0 — SECURITY & RBAC AUDIT

## 1. Xác thực & Quản lý phiên
- **Supabase Auth thật**: Tích hợp qua `src/services/supabaseAuthClient.ts`, chỉ giữ access token JWT trong bộ nhớ (không lưu raw token hay secrets trong `localStorage`).
- **Dọn dữ liệu Demo có chọn lọc**: `src/utils/demoStorageGuard.ts` chạy trước khi mount React ở `src/main.tsx`, xóa khóa phiên Demo cũ nhưng **giữ nguyên** phiên xác thực Supabase hợp lệ.
- **Không tự động đăng nhập / không cấp điểm Demo**: Trong Production (`ALLOW_DEMO_DATA=false`), tài khoản mới bắt đầu với `0` điểm và không có dữ liệu mẫu.

## 2. RBAC & Bảo vệ Route / API
- **Frontend**: `AdminRouteGuard` chặn toàn bộ các route `/admin/*` khi chưa đăng nhập hoặc không đủ quyền; Role Switcher bị loại bỏ hoàn toàn trong Production.
- **Backend APIs (Fail-Closed)**:
  - `POST /api/v5/orders/checkout`: Trả `503 SERVICE_NOT_CONFIGURED` nếu thiếu `VOUCHER_SIGNING_SECRET` trong Production (chặn triệt để fallback về khóa demo trong `server/lib/pricingAndInventory.ts`).
  - `POST /api/v7/vouchers/verify`: Yêu cầu JWT + vai trò hợp lệ (`partner_owner`, `partner_staff`, `support`, `finance`, `admin`, `super_admin`) trong Production hoặc khi bật `ENABLE_REAL_AUTH=true`; xác minh HMAC-SHA256 bằng `crypto.timingSafeEqual`.
  - `GET /api/v7/service-health`: Fail-closed `401` trong Production nếu chưa xác thực admin.
  - `POST /api/v5/payments/payos/create` & `webhook`: Fail-closed `503` khi `ENABLE_REAL_PAYMENTS=false`. Webhook kiểm tra chữ ký HMAC-SHA256 bằng `timingSafeEqual`, kiểm tra `amount_vnd` theo DB, dùng RPC atomic `ntrip_record_payment_webhook_atomic`, chỉ cache fast-path sau khi DB commit.
- **Database (Supabase RLS & RPC)**:
  - Migration `0008_ntrip_v730_auth_rbac_rpc_hardening.sql` khóa chặt 4 RPC nhạy cảm về `service_role`, thêm trigger `ntrip_guard_user_role_insert` ngăn tự gán `admin`/`super_admin`, và siết policy `users_update_own`.
  - Migration `0009_ntrip_v732_open_map_postgis_optional.sql` chỉ kiểm tra `pg_available_extensions` an toàn, không lỗi nếu chưa bật PostGIS.

## 3. Bảo vệ khóa bí mật & Hạ tầng không phát sinh phí
- `npm run check:secrets` quét toàn bộ `src/`, `api/`, `server/`, `supabase/` đảm bảo không có khóa API, token hay secret bị ghi cứng.
- Không cho phép dùng Google Maps, Google Places, Mapbox, Gemini trả phí hoặc bật thanh toán hạ tầng tự động.
- Các proxy bản đồ `/api/v7/map/geocode` và `/api/v7/map/route` kiểm tra chặt tham số đầu vào (trả `400` cho query/tọa độ không hợp lệ), rate-limit và có bộ nhớ đệm.

## 4. Rủi ro còn tồn đọng trước khi Go-Live
1. Chưa xác nhận migration `0008` đã được thực thi trên database Production `owocufgyidzxssqkwyad`.
2. Cần kiểm tra chéo tên biến môi trường `VOUCHER_SIGNING_SECRET`, `PAYOS_*`, `ALLOW_DEMO_DATA=false` trên bảng điều khiển Vercel Production.
3. Chưa chạy kiểm thử xâm nhập/auth thật đối với callback webhook PayOS qua URL HTTPS công khai.
