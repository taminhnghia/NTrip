# NTRIP V8.0 UNIFIED — ONE-TIME SETUP & OWNER ACTIONS (ZERO SECRETS)

## Các bước thực hiện một lần (chỉ những gì cần tài khoản chủ sở hữu)

| Dịch vụ | Màn hình | Việc cần làm | Xác minh thành công |
|---------|----------|--------------|---------------------|
| GitHub | Local Git / Repo `NTrip` | Commit & push bản mã nguồn đã hợp nhất lên nhánh `feat/ntrip-v8-unified` rồi mở PR (vì `/app/applet` không có `.git`) | Nhánh hiển thị đủ `/src/core/v8`, `/api/v8`, `0010` |
| Supabase (`owocufgyidzxssqkwyad`) | SQL Editor | Chụp backup, chạy `0008` (bắt buộc), `0009` (tùy chọn), `0010` (mở rộng không phá hủy) | 5 bảng `ntrip_*` xuất hiện, RLS bật sẵn |
| Supabase Auth | Authentication → URL Configuration | Đặt Site URL & Redirect URLs khớp `https://ntrip-virid.vercel.app/auth/callback` và `/reset-password` | Đăng ký/đặt lại mật khẩu chuyển hướng đúng |
| Vercel (`NTrip`) | Settings → Environment Variables | Đặt `NTRIP_ENV=PRODUCTION`, `ALLOW_DEMO_DATA=false`, `VITE_ALLOW_DEMO_DATA=false`, `ENABLE_REAL_AUTH=true`, `ENABLE_REAL_PAYMENTS=false`, `ENABLE_REAL_EMAIL=false`, `VOUCHER_SIGNING_SECRET` (backend only) | Redeploy thành công, `GET /api/v8/platform-status` trả `LIVE_PILOT` |
| PayOS | Dashboard (chỉ khi sẵn sàng thử nghiệm) | Đăng ký webhook `https://<domain>/api/v5/payments/payos/webhook` và duyệt thử nghiệm `2,000 / 5,000 / 10,000 VND` | Webhook xác thực chữ ký HMAC thành công |

**Không cần cấu hình**: Google Maps, Google Places, Mapbox, Gemini trả phí, hoặc nâng cấp gói tự động.
