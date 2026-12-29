# NTRIP V8.0 UNIFIED — INTEGRATION STATUS

| Thành phần / Dịch vụ | Trạng thái thực tế | Ghi chú |
|----------------------|--------------------|---------|
| OpenFreeMap / OpenStreetMap | VERIFIED (Local) | Mã nguồn mở miễn phí, không cần khóa API trả phí |
| Nominatim Proxy (`/api/v7/map/geocode`) | VERIFIED (Local) | Kiểm tra đầu vào `400`, rate limit & cache |
| OSRM Proxy (`/api/v7/map/route`) | VERIFIED (Local) | Kiểm tra đầu vào `400` + fallback đường thẳng trung thực |
| NTrip Pro v1.2.0 Contract (`/api/v8/integration/v1-2`) | VERIFIED (Local HMAC + Replay Guard) | `crypto.timingSafeEqual` HMAC-SHA256, canonical JSON, skew `±300s`, fail-closed `503` in PROD; durable PostgreSQL replay RPC (`0011`) chờ chạy live |
| Platform Status API (`/api/v8/platform-status`) | VERIFIED (Local) | Đồng bộ `operatingMode`, `officialDomain: https://ntrip.asia`, `indexingEnabled: false`, `integrationHmacConfigured` |
| Supabase DB (`owocufgyidzxssqkwyad`) | CONFIGURATION REQUIRED | Chưa xác nhận đã chạy `0008`/`0009`/`0010`/`0011` trên live |
| Supabase Auth | CONFIGURATION REQUIRED | Code hoàn chỉnh; chưa test live với URL Vercel / `ntrip.asia` |
| Supabase Storage | CONFIGURATION REQUIRED | Cần kiểm tra bucket/MIME policies live |
| PayOS | DISABLED (`ENABLE_REAL_PAYMENTS=false`) | Đã có HMAC + atomic RPC; cần kiểm chứng webhook live |
| Resend / SMTP | DISABLED (`ENABLE_REAL_EMAIL=false`) | Chờ cấu hình `RESEND_API_KEY`, `EMAIL_FROM=no-reply@ntrip.asia` & SPF/DKIM |
| TIM Ecosystem Connectors (12 đầu nối) | CONTRACT_READY / SYNTHETIC_PILOT / UNCONFIGURED | Không giả lập kết nối live |
| Google Maps / Mapbox / Gemini trả phí | BLOCKED (Policy) | Cấm theo nguyên tắc Zero-Cost |
