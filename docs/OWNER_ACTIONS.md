# NTRIP V8.0 UNIFIED — OWNER ACTIONS (CHỈ CÁC BƯỚC CẦN CHỦ SỞ HỮU)

> Không bao giờ dán khóa bí mật vào chat hoặc mã nguồn Git. Chỉ nhập trực tiếp trên bảng điều khiển của từng dịch vụ.

| # | Dịch vụ | Màn hình | Trường / Thao tác | Lý do | Cách xác minh |
|---|---------|----------|-------------------|-------|---------------|
| 1 | GitHub | Local terminal / Repo `NTrip` | Commit & push lên nhánh `feat/ntrip-v8-unified` rồi mở PR | Thư mục làm việc `/app/applet` không có `.git` | Nhánh xuất hiện `src/core/v8/`, `api/v8/`, `0010` |
| 2 | Supabase (`owocufgyidzxssqkwyad`) | Database → Backups & SQL Editor | Tạo backup snapshot, sau đó chạy `0008` (bắt buộc), `0009` (tùy chọn), `0010` (cộng thêm không phá hủy) | Bảo vệ RBAC/RPC & bổ sung 5 bảng `ntrip_*` có RLS | 5 bảng mới xuất hiện, dữ liệu cũ nguyên vẹn |
| 3 | Supabase Auth | Authentication → URL Configuration | Cập nhật Site URL & Redirect URLs khớp `https://ntrip-virid.vercel.app/auth/callback` và `/reset-password` | Đăng ký, xác thực email và đặt lại mật khẩu hoạt động thật | Thử luồng thật bằng email của bạn |
| 4 | Vercel (`NTrip`) | Settings → Environment Variables | Đặt `NTRIP_ENV=PRODUCTION`, `ALLOW_DEMO_DATA=false`, `VITE_ALLOW_DEMO_DATA=false`, `ENABLE_REAL_AUTH=true`, `ENABLE_REAL_PAYMENTS=false`, `ENABLE_REAL_EMAIL=false`, `VOUCHER_SIGNING_SECRET` (chỉ backend) | Đồng bộ Frontend/Backend & khóa thương mại an toàn | Redeploy xong, `GET /api/v8/platform-status` trả `LIVE_PILOT` |
| 5 | PayOS (chỉ khi sẵn sàng) | PayOS Dashboard | Cấu hình webhook HTTPS `https://<domain>/api/v5/payments/payos/webhook`; duyệt thử nghiệm `2.000 / 5.000 / 10.000 VND` | Kiểm chứng giao dịch thật có kiểm soát | Webhook xác thực chữ ký HMAC & ghi nhận đối soát |
| 6 | Tên miền chính thức (sau) | Vercel Domains + DNS + Supabase + PayOS | Trỏ domain thật, cập nhật `ALLOWED_ORIGINS`, gỡ `noindex, nofollow` | Chuyển đổi sang vận hành thương mại công khai | Truy cập domain thật HTTPS, SEO hoạt động |
