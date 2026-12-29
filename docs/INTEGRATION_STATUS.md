# NTRIP V8.0 UNIFIED — INTEGRATION STATUS

| Thành phần / Dịch vụ | Trạng thái thực tế | Ghi chú |
|----------------------|--------------------|---------|
| OpenFreeMap / OpenStreetMap | VERIFIED (Local) | Mã nguồn mở miễn phí, không cần khóa API trả phí |
| Nominatim Proxy (`/api/v7/map/geocode`) | VERIFIED (Local) | Kiểm tra đầu vào `400`, rate limit & cache |
| OSRM Proxy (`/api/v7/map/route`) | VERIFIED (Local) | Kiểm tra đầu vào `400` + fallback đường thẳng trung thực |
| NTrip Pro v1.2.0 Contract (`/api/v8/integration/v1-2`) | IMPLEMENTED | HMAC constant-time, skew `±300s`, nonce replay, outbox DLQ |
| Supabase DB (`owocufgyidzxssqkwyad`) | CONFIGURATION REQUIRED | Chưa xác nhận đã chạy `0008`/`0009`/`0010` trên live |
| Supabase Auth | CONFIGURATION REQUIRED | Code hoàn chỉnh; chưa test live với URL Vercel |
| Supabase Storage | CONFIGURATION REQUIRED | Cần kiểm tra bucket/MIME policies live |
| PayOS | DISABLED (`ENABLE_REAL_PAYMENTS=false`) | Đã có HMAC + atomic RPC; cần kiểm chứng webhook live |
| Resend / SMTP | DISABLED (`ENABLE_REAL_EMAIL=false`) | Chờ cấu hình `RESEND_API_KEY`, `EMAIL_FROM` & SPF/DKIM |
| TIM Ecosystem Connectors (12 đầu nối) | CONTRACT_READY / SYNTHETIC_PILOT / UNCONFIGURED | Không giả lập kết nối live |
| Google Maps / Mapbox / Gemini trả phí | BLOCKED (Policy) | Cấm theo nguyên tắc Zero-Cost |
