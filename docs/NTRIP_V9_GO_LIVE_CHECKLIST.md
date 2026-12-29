# NTRIP V9.0 — GO-LIVE CHECKLIST

Thực hiện theo đúng thứ tự dưới đây. Chỉ chuyển sang giai đoạn sau khi giai đoạn trước đã xác nhận **PASS** trên môi trường live.

## Giai đoạn 1 — Database & Bảo mật Supabase (`owocufgyidzxssqkwyad`)
- [ ] Sao lưu snapshot database hiện hữu trước khi áp dụng migration.
- [ ] Chạy `supabase/migrations/0008_ntrip_v730_auth_rbac_rpc_hardening.sql`.
- [ ] (Tùy chọn) Chạy `supabase/migrations/0009_ntrip_v732_open_map_postgis_optional.sql` — an toàn nếu chưa bật PostGIS.
- [ ] Xác nhận user mới đăng ký không thể tự nâng quyền `admin`/`super_admin` và có điểm ban đầu bằng `0`.

## Giai đoạn 2 — Đồng bộ biến môi trường & Redeploy Vercel
- [ ] Đặt trên Vercel Production:
  - `NTRIP_ENV=PRODUCTION`
  - `ALLOW_DEMO_DATA=false`
  - `VITE_ALLOW_DEMO_DATA=false`
  - `ENABLE_REAL_AUTH=true`
  - `ENABLE_REAL_PAYMENTS=false` (giữ tắt cho đến Giai đoạn 4)
  - `ENABLE_REAL_EMAIL=false` (giữ tắt cho đến khi xác thực Resend)
  - `VOUCHER_SIGNING_SECRET` (chỉ backend, không dùng tiền tố `VITE_`)
- [ ] Redeploy nhánh chính lên `https://ntrip-virid.vercel.app`.
- [ ] Kiểm tra HTTP live: `/build-meta.json`, `/sw.js`, `/api/v5/health`, `/api/v6/control-center`, `/map`, `/store/<slug>`.

## Giai đoạn 3 — Kiểm thử Auth, Bản đồ & Storefront trên trình duyệt thật
- [ ] Đăng ký tài khoản mới -> xác nhận không xuất hiện Minh Anh (Demo), điểm Demo, Role Switcher, nút Reset Demo.
- [ ] Đăng nhập / đăng xuất / quên mật khẩu / đổi mật khẩu hoạt động thật qua `/auth/callback` và `/reset-password`.
- [ ] Kiểm tra `/map`: tải bản đồ OpenFreeMap/OSM, tìm địa chỉ qua Nominatim, lọc giá tối đa, lưu yêu thích, thêm vào lịch trình, mở gian hàng `/store/:slug`, tính lộ trình OSRM.
- [ ] Kiểm tra `/admin/service-health` chỉ truy cập được bằng tài khoản quản trị.

## Giai đoạn 4 — Kích hoạt Thanh toán PayOS & Email Resend (khi sẵn sàng)
- [ ] Cấu hình PayOS webhook trỏ về `https://<domain>/api/v5/payments/payos/webhook`.
- [ ] Kiểm tra tạo link thanh toán & webhook chữ ký hợp lệ ở môi trường thử nghiệm có kiểm soát.
- [ ] Khi toàn bộ giao dịch & đối soát chính xác: chuyển `ENABLE_REAL_PAYMENTS=true`.
- [ ] Khi xác thực SPF/DKIM domain cho Resend: cấu hình `RESEND_API_KEY`, `EMAIL_FROM`, chuyển `ENABLE_REAL_EMAIL=true`.

## Giai đoạn 5 — Chuyển đổi Tên miền Chính thức & Rollback
- [ ] Gắn tên miền thương mại trên Vercel và cập nhật `ALLOWED_ORIGINS`.
- [ ] Cập nhật canonical URL, OpenGraph URL, `sitemap.xml`, `robots.txt` và gỡ `noindex, nofollow`.
- [ ] **Kế hoạch Rollback**: Nếu phát hiện sự cố sau khi bật thương mại, lập tức đặt lại `ENABLE_REAL_PAYMENTS=false` trên Vercel và rollback về deployment ổn định trước đó; không xóa dữ liệu bảng Production.
