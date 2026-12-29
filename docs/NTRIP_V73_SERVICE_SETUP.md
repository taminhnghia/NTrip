# NTrip V7.3.0 / V7.3.1 — Hướng dẫn thiết lập biến môi trường Production

> **Bảo mật**: File này **chỉ liệt kê tên biến và trạng thái**, tuyệt đối **không** chứa giá trị bí mật thật. Không gắn tiền tố `VITE_` cho bất kỳ khóa bí mật server-side nào.

---

## 1. Biến đã có trên Production (Giữ nguyên / đối chiếu)

| Nhóm | Tên biến | Phạm vi | Ghi chú |
| --- | --- | --- | --- |
| Supabase Server | `SUPABASE_URL` | Server | Trỏ đúng project `owocufgyidzxssqkwyad` |
| Supabase Server | `SUPABASE_ANON_KEY` | Server | Dùng xác minh token user |
| Supabase Server | `SUPABASE_SERVICE_ROLE_KEY` | Server (bí mật) | **Không** lộ ra client, dùng cho RPC đặc quyền |
| Môi trường Server | `NTRIP_ENV` | Server | Phải là `PRODUCTION` |

---

## 2. Biến cần kiểm tra & cập nhật giá trị cho Production

| Tên biến | Phạm vi | Giá trị Production yêu cầu | Lý do |
| --- | --- | --- | --- |
| `ALLOW_DEMO_DATA` | Server | `false` | Khóa cứng dữ liệu Demo ở backend |
| `ENABLE_REAL_DATABASE` | Server | `true` | Bật đọc/ghi PostgreSQL thật |
| `ENABLE_REAL_AUTH` | Server | `true` | Bật xác thực Bearer JWT thật |
| `ENABLE_REAL_PAYMENTS` | Server | `false` | Giữ tắt cho tới khi phê duyệt PayOS |
| `ENABLE_REAL_EMAIL` | Server | `false` | Giữ tắt cho tới khi xác minh Resend |
| `VITE_ENABLE_INDEXING` | Client | `false` | Giữ `noindex` trong giai đoạn kiểm thử |

---

## 3. Biến cần bổ sung trên Vercel Production (Để Frontend đồng bộ & chạy Auth thật)

| Tên biến | Phạm vi | Giá trị Production yêu cầu | Ghi chú |
| --- | --- | --- | --- |
| `VITE_APP_MODE` | Client | `PRODUCTION` | Bắt buộc khớp với `NTRIP_ENV=PRODUCTION` |
| `VITE_DATA_MODE` | Client | `live` | Khóa cứng live mode phía trình duyệt |
| `VITE_ALLOW_DEMO_DATA` | Client | `false` | Khóa cứng tắt toàn bộ Demo/Reset Demo/Role Switcher |
| `VITE_SUPABASE_URL` | Client | URL project `owocufgyidzxssqkwyad` | Khóa công khai dùng cho Auth client |
| `VITE_SUPABASE_ANON_KEY` | Client | Anon key của project trên | Khóa công khai (RLS bảo vệ dữ liệu) |
| `VITE_ENABLE_REAL_AUTH` | Client | `true` | Kích hoạt các trang `/login`, `/register`, `/forgot-password`, `/reset-password` |
| `VITE_ENABLE_REAL_DATABASE` | Client | `true` | Đồng bộ trạng thái kết nối live phía client |
| `VITE_ENABLE_REAL_PAYMENTS` | Client | `false` | Giữ đồng bộ trạng thái tắt thanh toán thật |
| `VITE_ENABLE_GOOGLE_OAUTH` | Client | `false` | Chỉ đổi `true` khi đã cấu hình Google OAuth trên Supabase |
| `VITE_SITE_URL` | Client | Domain chính thức (`https://...`) | Thay thế hoàn toàn URL tạm `ntrip-virid.vercel.app` khi cutover |
| `SITE_URL` | Server | Domain chính thức (`https://...`) | Dùng sinh link redirect / email |
| `APP_URL` | Server | Domain chính thức (`https://...`) | Tương thích các handler cũ |
| `ALLOWED_ORIGINS` | Server | Danh sách origin hợp lệ cách nhau dấu phẩy | Khóa CORS chặt trên Production |
| `VOUCHER_SIGNING_SECRET` | Server (bí mật) | Chuỗi ngẫu nhiên >= 32 ký tự | Bắt buộc trong `PRODUCTION` (`serverEnv.ts`) |
| `CRON_SECRET` | Server (bí mật) | Chuỗi ngẫu nhiên >= 32 ký tự | Bảo vệ `/api/v6/jobs/run` |

---

## 4. Dịch vụ để dành cho đợt kích hoạt thương mại sau

- **PayOS** (chỉ bật khi owner phê duyệt): `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `PAYOS_API_ENDPOINT=https://api-merchant.payos.vn`.
- **Resend Email** (chỉ bật sau khi xác minh domain): `RESEND_API_KEY`, `EMAIL_FROM=no-reply@ntrip.vn`.
- **Khóa an toàn thương mại**: Giữ `ENABLE_MONETARY_REWARDS_REDEMPTION=false`, `ENABLE_AUTO_AFFILIATE_PAYOUTS=false`, `ENABLE_NTRIP_PRO_SYNC=false`, `ENABLE_PILOT_MODE=false`.
- **Lưu ý build lại**: Mọi biến bắt đầu bằng `VITE_` chỉ được nhúng vào bundle sau khi **Redeploy** trên Vercel.
