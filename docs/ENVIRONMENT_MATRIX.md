# NTRIP V8.0 UNIFIED — ENVIRONMENT MATRIX (ZERO SECRETS)

| Biến môi trường | Phạm vi | Phân loại | Bắt buộc cho Live Pilot | Ghi chú |
|-----------------|---------|-----------|-------------------------|---------|
| `NTRIP_ENV` | Server | Public Config | Có | Đặt `PRODUCTION` trên Vercel Production |
| `ALLOW_DEMO_DATA` | Server | Public Config | Có | Đặt `false` trên Production |
| `VITE_APP_MODE` | Client | Public Config | Có | Đặt `PRODUCTION` trên Production |
| `VITE_ALLOW_DEMO_DATA` | Client | Public Config | Có | Đặt `false` trên Production |
| `ENABLE_REAL_AUTH` | Server | Feature Flag | Có | Đặt `true` khi Supabase Auth sẵn sàng |
| `ENABLE_REAL_PAYMENTS` | Server | Feature Flag | Không (giữ `false`) | Chỉ bật sau khi test webhook PayOS live |
| `ENABLE_REAL_EMAIL` | Server | Feature Flag | Không (giữ `false`) | Chỉ bật sau khi xác thực Resend SPF/DKIM |
| `VITE_SUPABASE_URL` | Client | Public Config | Có | URL project `owocufgyidzxssqkwyad` |
| `VITE_SUPABASE_ANON_KEY` | Client | Public Key | Có | Anon key công khai theo RLS |
| `SUPABASE_URL` | Server | Server Config | Có | Trùng project Supabase canonical |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | **SECRET** | Có | Tuyệt đối không dùng tiền tố `VITE_` |
| `VOUCHER_SIGNING_SECRET` | Server | **SECRET** | Có | Backend-only; checkout fail-closed nếu thiếu |
| `PAYOS_CLIENT_ID` / `PAYOS_API_KEY` / `PAYOS_CHECKSUM_KEY` | Server | **SECRET** | Khi bật PayOS | Chỉ giữ trên server |
| `RESEND_API_KEY` / `EMAIL_FROM` | Server | **SECRET** / Config | Khi bật Email | Tuỳ chọn |
| `ALLOWED_ORIGINS` | Server | Server Config | Khuyến nghị | Danh sách origin HTTPS hợp lệ |
