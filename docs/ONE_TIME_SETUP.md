# NTRIP V8.0 UNIFIED — ONE-TIME SETUP & OWNER ACTIONS (ZERO SECRETS)

## Các bước thực hiện một lần (chỉ những gì cần tài khoản chủ sở hữu)

| Dịch vụ | Màn hình | Việc cần làm | Xác minh thành công |
|---------|----------|--------------|---------------------|
| GitHub | Local Git / Repo `NTrip` (`62b4b754bf5fdcae658e7596f889d7cb48aaf927`) | Tạo nhánh riêng `feat/ntrip-v8-grand-final-hardening`, commit & push mã nguồn (không commit thẳng vào `main`), mở 1 PR duy nhất và xác minh CI `52491407447` xanh lại (vì `/app/applet` không có `.git`) | Nhánh hiển thị đủ `/src/core/v8`, `/api/v8`, migrations `0010` & `0011`, không còn `test-results/` |
| Supabase (`owocufgyidzxssqkwyad`) | Database → Backups & SQL Editor | Chụp backup, chạy `0008` (bắt buộc), `0009` (tùy chọn), `0010` (foundation cộng thêm), `0011` (`ntrip_record_integration_webhook_atomic` khóa `service_role`) | 5 bảng `ntrip_*` + RPC replay atomic hoạt động, RLS bật sẵn |
| Supabase Auth | Authentication → URL Configuration | Đặt Site URL & Redirect URLs khớp cả tạm thời `https://ntrip-virid.vercel.app` và chính thức `https://ntrip.asia` (`/auth/callback`, `/reset-password`) | Đăng ký/đặt lại mật khẩu chuyển hướng đúng |
| Vercel (`NTrip`) | Settings → Environment Variables | Đặt `NTRIP_ENV=PRODUCTION`, `ALLOW_DEMO_DATA=false`, `VITE_ALLOW_DEMO_DATA=false`, `ENABLE_REAL_AUTH=true`, `ENABLE_REAL_PAYMENTS=false`, `ENABLE_REAL_EMAIL=false`, `NTRIP_OFFICIAL_DOMAIN=https://ntrip.asia`, `EMAIL_FROM=no-reply@ntrip.asia`, `VOUCHER_SIGNING_SECRET`, `NTRIP_INTEGRATION_HMAC_SECRET` (chỉ backend) | Redeploy thành công, `GET /api/v8/platform-status` trả `operatingMode: LIVE_PILOT`, `officialDomain: https://ntrip.asia`, `indexingEnabled: false`, `integrationHmacConfigured: true` |
| Resend / SMTP (tùy chọn khi bật email) | Resend Dashboard + DNS `ntrip.asia` | Xác thực SPF & DKIM cho `no-reply@ntrip.asia` trước khi bật `ENABLE_REAL_EMAIL=true` | Gửi thử email xác thực tài khoản vào inbox |
| PayOS | Dashboard (chỉ khi sẵn sàng thử nghiệm) | Đăng ký webhook `https://ntrip.asia/api/v5/payments/payos/webhook` và duyệt thử nghiệm `2,000 / 5,000 / 10,000 VND` | Webhook xác thực chữ ký HMAC & đối soát thành công |
| Tên miền & SEO (`https://ntrip.asia`) | Vercel Domains + DNS | Gắn domain `ntrip.asia`, giữ `noindex, nofollow` trong toàn bộ thời gian kiểm thử; chỉ gỡ khi chủ sở hữu duyệt Gate G18/G21 | HTTPS ổn định trên `ntrip.asia`, chưa lập chỉ mục khi còn testing |

**Không cần cấu hình**: Google Maps, Google Places, Mapbox, Gemini trả phí, hoặc nâng cấp gói tự động.
