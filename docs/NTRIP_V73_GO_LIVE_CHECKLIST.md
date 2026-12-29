# NTrip V7.3.0 / V7.3.1 — Danh mục Go-Live & chuyển đổi tên miền

Mục tiêu: Đưa NTrip từ môi trường kiểm thử nội bộ (`noindex, nofollow`) sang vận hành thương mại an toàn, không ảnh hưởng dữ liệu thật hoặc NTrip Pro.

---

## Giai đoạn A — Hoàn tất cấu hình Production nền (Chưa mở thanh toán)

- [ ] Sao lưu trạng thái database Supabase `owocufgyidzxssqkwyad` trước khi chạy migration.
- [ ] Chạy idempotent file `supabase/migrations/0008_ntrip_v730_auth_rbac_rpc_hardening.sql` và xác nhận 4 RPC đặc quyền chỉ còn quyền `EXECUTE` cho `service_role`.
- [ ] Cập nhật đầy đủ biến môi trường **Client + Server** trên Vercel theo `docs/NTRIP_V73_SERVICE_SETUP.md`.
- [ ] Redeploy Vercel Production để Vite nhúng đúng `VITE_*` (các biến `VITE_*` chỉ có hiệu lực sau khi build lại).
- [ ] Kiểm tra trên trình duyệt ẩn danh (và trình duyệt từng mở bản Demo cũ):
  - Header khi chưa đăng nhập hiển thị **Đăng nhập** + **Đăng ký**, **không** thấy `Minh Anh (Demo)`.
  - Không thấy nút `Reset Demo` ở footer, Tài khoản hay Admin.
  - Không thấy `Role Switcher` hay nhãn `Trips (VI)`, `Bookings (VI)`.
- [ ] Kiểm tra end-to-end Supabase Auth thật với 1 tài khoản thử nghiệm:
  - Đăng ký -> nhận email xác thực -> nhấn link `/auth/callback` -> đăng nhập -> kiểm tra điểm khởi đầu `= 0` -> đổi mật khẩu -> quên mật khẩu -> đăng xuất.
  - Kiểm tra tài khoản customer bị chặn truy cập `/admin` và `/api/v6/control-center` trả `403`.

## Giai đoạn B — Chuyển đổi tên miền thương mại chính thức

- [ ] Trỏ DNS domain chính thức vào dự án Vercel NTrip và cấp chứng chỉ HTTPS.
- [ ] Cập nhật `SITE_URL`, `APP_URL`, `VITE_SITE_URL`, `ALLOWED_ORIGINS` sang domain chính thức (giữ `https://`).
- [ ] Cập nhật **Site URL** và **Redirect URLs** trong Supabase Auth (`/auth/callback`, `/vi/auth/callback`, `/en/auth/callback`, `/zh/auth/callback`, `/ja/auth/callback`, `/reset-password`).
- [ ] Cập nhật các thẻ tĩnh trong `index.html`: `og:url`, `canonical`, `og:image`, `twitter:image` và JSON-LD `url` từ `https://ntrip-virid.vercel.app/` sang domain chính thức.
- [ ] Giữ `<meta name="robots" content="noindex, nofollow" />` cho tới khi hoàn tất kiểm thử trên domain thật; chỉ đổi sang `index, follow` và `VITE_ENABLE_INDEXING=true` đúng ngày mở công khai.

## Giai đoạn C — Kích hoạt email & thanh toán (Chỉ sau phê duyệt thương mại)

- [ ] **Resend Email**: Xác minh DNS domain (`SPF`, `DKIM`, `DMARC`), nạp `RESEND_API_KEY`, kiểm tra gửi thực tế rồi mới đặt `ENABLE_REAL_EMAIL=true`.
- [ ] **PayOS**: Hoàn tất duyệt merchant, cấu hình webhook HTTPS trên domain chính thức, nạp `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, test giao dịch nhỏ thành công + đối soát idempotency rồi mới đặt `ENABLE_REAL_PAYMENTS=true`.
- [ ] Giữ `ENABLE_MONETARY_REWARDS_REDEMPTION=false` và `ENABLE_AUTO_AFFILIATE_PAYOUTS=false` cho tới khi bộ phận tài chính phê duyệt.

## Giai đoạn D — Kế hoạch Rollback

1. **Tắt nhanh giao dịch nếu có sự cố**: Đặt `ENABLE_REAL_PAYMENTS=false` / `ENABLE_REAL_EMAIL=false` trên Vercel và redeploy.
2. **Rollback giao diện/API**: Promote bản deployment ổn định gần nhất trong Vercel Deployments.
3. **Database**: Migration `0008` chỉ siết quyền `EXECUTE` / RLS, không xóa dữ liệu; nếu cần điều chỉnh policy, dùng migration mới tiếp theo (`0009_*`) thay vì sửa lịch sử.
