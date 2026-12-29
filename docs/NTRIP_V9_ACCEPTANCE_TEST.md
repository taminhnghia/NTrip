# NTRIP V9.0 — ACCEPTANCE TEST MATRIX (40 HẠNG MỤC)

> Nguyên tắc trung thực: Mọi mục chỉ ghi **PASS** khi đã được kiểm chứng cục bộ bằng lệnh/test tự động. Các mục phụ thuộc Supabase Production, Vercel live, PayOS thật, Resend thật hoặc trình duyệt live được ghi rõ **NOT_RUN**.

| # | Nhóm | Hạng mục kiểm thử | Trạng thái | Ghi chú / Bằng chứng |
|---|------|-------------------|------------|----------------------|
| 1 | Runtime | Build Vite (`npm run build`) | PASS (Local) | Xác minh ở cổng kiểm tra cuối V9.0 |
| 2 | Runtime | Kiểm tra TypeScript (`tsc --noEmit`) | PASS (Local) | Xác minh ở cổng kiểm tra cuối V9.0 |
| 3 | Runtime | Đồng bộ phiên bản (`check:version`) | PASS (Local) | Giữ baseline `7.3.0` / `ntrip-static-v730` |
| 4 | Security | Quét bí mật (`check:secrets`) | PASS (Local) | 0 secrets rò rỉ trong mã nguồn |
| 5 | Data | Chất lượng dữ liệu mẫu (`check:data`) | PASS (Local) | 2,450 records hợp lệ |
| 6 | i18n | Cân bằng 4 ngôn ngữ (`check:i18n`) | PASS (Local) | Gồm cả namespace `v90.*` (`vi/en/zh/ja`) |
| 7 | i18n | Không rò rỉ tiếng Việt cứng (`check:hardcoded-i18n`) | PASS (Local) | 0 vi phạm rò rỉ |
| 8 | Regression | 39 bộ test cũ (V2–V7.3.2) | PASS (Local) | Bảo toàn `README.md` baseline `V7.1.2` |
| 9 | Routing | Route `/map` không bị trùng lặp | PASS (Local) | Xác minh bởi `ntripV90.test.ts` |
| 10 | Routing | Route `/store/:slug` hoạt động song song `/partners/:slug` | PASS (Local) | Xác minh bởi `ntripV90.test.ts` |
| 11 | Routing | Route Auth `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback` | PASS (Local) | Xác minh bởi `ntripV730.test.ts` |
| 12 | Routing | Route Tài khoản `/account`, `/account/settings`, `/account/security` | PASS (Local) | Xác minh bởi `ntripV730.test.ts` |
| 13 | Production | `ALLOW_DEMO_DATA=false` tắt Demo/Reset/Role Switcher | PASS (Local) | Xác minh bởi `ntripV730.test.ts` |
| 14 | Storage | Dọn khóa Demo cũ không xóa phiên Auth thật | PASS (Local) | Xác minh bởi `demoStorageGuard` test |
| 15 | Auth | Đăng ký/đăng nhập/đăng xuất Supabase thật | NOT_RUN | Cần chạy live với Supabase `owocufgyidzxssqkwyad` |
| 16 | Auth | Xác thực email & đặt lại mật khẩu | NOT_RUN | Cần cấu hình SMTP/Resend & redirect URLs live |
| 17 | RBAC | Bảo vệ `/admin/*` qua `AdminRouteGuard` | PASS (Local) | Mã nguồn & unit test |
| 18 | RBAC | Migration `0008` khóa 4 RPC nhạy cảm | PASS (SQL static) | Chưa xác nhận đã chạy trên DB Production |
| 19 | Security | `/api/v5/orders/checkout` fail-closed khi thiếu auth / `VOUCHER_SIGNING_SECRET` | PASS (Local) | Trả `401` trước khi lộ config, sau đó chặn `503 SERVICE_NOT_CONFIGURED` nếu thiếu secret |
| 20 | Security | `/api/v7/vouchers/verify` fail-closed `401` trên Production | PASS (Local) | Xác minh bởi `ntripV90.test.ts` |
| 21 | Security | `/api/v7/vouchers/verify` xác minh token HMAC hợp lệ & từ chối token giả | PASS (Local) | Xác minh bởi `ntripV90.test.ts` |
| 22 | Payment | `/api/v5/payments/payos/webhook` fail-closed `503` khi tắt | PASS (Local) | Xác minh bởi `ntripV90.test.ts` |
| 23 | Payment | Giao dịch & webhook PayOS thật qua HTTPS | NOT_RUN | Đang giữ `ENABLE_REAL_PAYMENTS=false` |
| 24 | Map | Chặn Google Maps / Mapbox trong adapter & config | PASS (Local) | Xác minh bởi `ntripV732.test.ts` |
| 25 | Map | `/api/v7/map/geocode` kiểm tra lỗi đầu vào `400` | PASS (Local) | Xác minh bởi `ntripV732.test.ts` |
| 26 | Map | `/api/v7/map/route` kiểm tra lỗi đầu vào `400` | PASS (Local) | Xác minh bởi `ntripV732.test.ts` |
| 27 | Map | Map Commerce 360 lưu state `sessionStorage` | PASS (Local) | Xác minh bởi `ntripV90.test.ts` |
| 28 | Map | Map Commerce 360 lọc giá tối đa & badge đối tác/tham khảo | PASS (Local) | Xác minh bởi `ntripV90.test.ts` |
| 29 | Map | Map Commerce 360 Wishlist & Thêm vào lịch trình | PASS (Local) | Xác minh bởi `ntripV90.test.ts` |
| 30 | Map | Chọn tọa độ đối tác (`PropertyLocationPicker`) & Bản đồ lịch trình (`ItineraryMapView`) | PASS (Local) | Xác minh bởi `ntripV732.test.ts` |
| 31 | Storefront | Storefront 360 chia sẻ link `/store/:slug` & bản đồ thu nhỏ | PASS (Local) | Xác minh bởi `ntripV90.test.ts` |
| 32 | Infra | `/api/v7/service-health` fail-closed `401` trên Production | PASS (Local) | Xác minh bởi `ntripV732.test.ts` |
| 33 | Infra | Migration `0009` kiểm tra PostGIS an toàn | PASS (Local) | Xác minh bởi `ntripV732.test.ts` |
| 34 | UX | Header hiện Partner từ `md` & Tin nhắn khi đã đăng nhập | PASS (Local) | Đã cập nhật `AppLayout.tsx` |
| 35 | UX | Mobile bottom nav: Trang chủ · Khám phá · Bản đồ · Chuyến đi · Tài khoản | PASS (Local) | Đã cập nhật `AppLayout.tsx` |
| 36 | UX | Homepage có dải CTA Bản đồ mở / Gian hàng / Lập lịch trình | PASS (Local) | Đã cập nhật `HomePage.tsx` |
| 37 | Live HTTP | Kiểm tra thực tế `/build-meta.json`, `/sw.js`, `/api/v5/health`, `/api/v6/control-center` sau redeploy | NOT_RUN | Cần chạy sau khi push & deploy Vercel |
| 38 | Live Map | Tải tile OpenFreeMap/OSM & gọi OSRM/Nominatim live trên production | NOT_RUN | Cần kiểm tra trình duyệt thật sau deploy |
| 39 | Email | Gửi email thật qua Resend | NOT_RUN | Đang giữ `ENABLE_REAL_EMAIL=false` |
| 40 | SEO | Gỡ `noindex, nofollow` & gắn domain thương mại chính thức | NOT_RUN | Chờ chốt tên miền chính thức |
