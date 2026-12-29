# NTRIP V9.0 — MASTER EXECUTION REPORT

**Repository**: `https://github.com/taminhnghia/NTrip.git`  
**Temporary Deployment**: `https://ntrip-virid.vercel.app`  
**Supabase Project**: `owocufgyidzxssqkwyad` (độc lập hoàn toàn với NTrip Pro)  
**Package Baseline**: `7.3.0` (`ntrip-static-v730`) — giữ nguyên để đảm bảo tương thích với bộ kiểm thử tự động hiện hữu.  
**Trạng thái thương mại**: **COMMERCIAL_DISABLED** (`ENABLE_REAL_PAYMENTS=false`, `ENABLE_REAL_EMAIL=false`, SEO `noindex, nofollow`).

---

## 1. Tổng kết thực thi theo cấp độ ưu tiên (P0 – P4)

### P0 — Production Cleanup, Routing & Voucher Security
- **Khắc phục lỗi route trùng lặp `/map`**: Trong `src/App.tsx`, đã xóa route cũ `<Route path="map" element={<StaysPage forceMap />} />` vốn đang che khuất `OpenMapExplorerPage`. Route `/map` hiện trỏ duy nhất tới bản đồ mở thương mại.
- **Khóa chặt ký voucher trên Production**: Trong `api/v5/orders/checkout.ts`, bổ sung kiểm tra fail-closed: nếu `config.isProduction && !config.security.voucherSigningSecret` thì trả ngay `503 SERVICE_NOT_CONFIGURED`, tuyệt đối không fallback về khóa demo.
- **Bổ sung endpoint xác minh voucher phía server**: Tạo `api/v7/vouchers/verify.ts` (`POST /api/v7/vouchers/verify`) dùng `verifyVoucherToken()` (HMAC-SHA256 + `crypto.timingSafeEqual`), kiểm tra RBAC fail-closed (`partner_owner`, `partner_staff`, `support`, `finance`, `admin`, `super_admin`) trên Production / khi bật `ENABLE_REAL_AUTH=true`.
- **Rà soát tích hợp PayOS**: `api/v5/payments/payos/webhook.ts` và `create.ts` đã kiểm tra HMAC-SHA256 bằng `timingSafeEqual`, đối chiếu `amount_vnd` theo DB, dùng RPC atomic `ntrip_record_payment_webhook_atomic`, chỉ cache replay sau khi ghi DB, kiểm tra origin HTTPS hợp lệ và fail-closed `503` khi `ENABLE_REAL_PAYMENTS=false`.
- **Đồng bộ Production vs Demo (kế thừa V7.3.0)**: Không tự động khởi tạo hay fallback sang dữ liệu Demo khi `ALLOW_DEMO_DATA=false`; bảo vệ phiên Supabase Auth thật khi dọn khóa Demo cũ trong Local Storage.

### P1 — Authentication, RBAC & Account Experience (kế thừa V7.3.0 / V7.3.1)
- Hoàn thiện đầy đủ các route `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback`, `/account`, `/account/settings`, `/account/security`.
- Người dùng mới có hồ sơ thật và điểm thưởng ban đầu bằng `0`.
- Không còn Role Switcher hoặc nút Reset Demo trong chế độ Production.
- Bảo vệ trang quản trị qua `AdminRouteGuard`; SQL migration `0008_ntrip_v730_auth_rbac_rpc_hardening.sql` khóa chặt 4 RPC nhạy cảm cho `service_role` và gia cố RLS.

### P2 — Open Map Commerce 360 & Partner Storefront 360
- **Map Commerce 360 (`src/pages/OpenMapExplorerPage.tsx`)**:
  - Sử dụng 100% hạ tầng mã nguồn mở miễn phí: OpenFreeMap/OpenStreetMap, proxy Nominatim (`/api/v7/map/geocode`), proxy OSRM (`/api/v7/map/route`).
  - Bổ sung lưu trạng thái vào `sessionStorage` (`ntrip_map_commerce_state_v9`).
  - Bổ sung bộ lọc giá tối đa (`priceFilter`), nhãn phân biệt **Gian hàng đối tác** vs **Địa điểm tham khảo**, nút **Lưu yêu thích (Wishlist)**, nút **Thêm vào lịch trình (Add to My Trip)**, nút **Vào gian hàng** (`/store/:slug`), đồng bộ marker-list và tính đường đi OSRM.
- **Partner Storefront 360 (`src/pages/LocalServicesPages.tsx` + route `/store/:slug`)**:
  - Thiết lập route chuẩn `/store/:slug` song song với `/partners/:slug`.
  - Bổ sung hero banner gian hàng, huy hiệu xác minh/demo điều khiển bởi `APP_CONFIG.allowDemoData`, nút chia sẻ liên kết gian hàng (`/store/:slug`), nút xem trên bản đồ mở, thẻ tóm tắt đánh giá/chính sách/chi nhánh, bản đồ thu nhỏ `NTripSmartMapCanvas` kèm chỉ đường OSM và tab dịch vụ đa ngôn ngữ `v90.allServices`.
- **Đối tác & Lịch trình (kế thừa V7.3.2)**: `PropertyLocationPicker` trong `PartnerPage.tsx` và `ItineraryMapView` trong `PlannerPage.tsx` hoạt động trên nền Open Map.

### P3 — UI/UX Super App & Pure 4-Language System
- **Header (`src/layouts/AppLayout.tsx`)**: Hiển thị liên kết **Trở thành đối tác** từ breakpoint `md`, thêm lối tắt **Tin nhắn** (`/messages`) cho thành viên đã đăng nhập, giữ rõ nút Đăng nhập / Đăng ký khi chưa đăng nhập và menu Avatar + Đăng xuất khi đã đăng nhập.
- **Mobile Bottom Navigation**: Cập nhật 5 mục rõ ràng theo chuẩn Super App: **Trang chủ (`/`) · Khám phá (`/discover`) · Bản đồ (`/map`) · Chuyến đi (`/planner`) · Tài khoản (`/account`)**.
- **Trang chủ (`src/pages/HomePage.tsx`)**: Bổ sung dải điều hướng nhanh tới Bản đồ mở, Danh bạ gian hàng, Lập lịch trình và Đăng ký đối tác (không chèn thêm dữ liệu Demo trong Production).
- **Bản địa hóa 4 ngôn ngữ thuần (`vi`, `en`, `zh`, `ja`)**: Bổ sung đầy đủ 28 khóa `v90.*` cân bằng trên cả 4 từ điển ngôn ngữ; `npm run check:i18n` và `npm run check:hardcoded-i18n` kiểm chứng 0 khóa thiếu, 0 rò rỉ tiếng Việt cứng.

### P4 — Zero-Cost Service Health & Testing
- `/admin/service-health` và `/api/v7/service-health` giám sát trung thực trạng thái hạ tầng miễn phí, chính sách chặn Google Maps/Mapbox và tắt tự động thanh toán.
- Bộ kiểm thử tự động mới `src/tests/ntripV90.test.ts` (suite thứ **40**) được tích hợp vào `npm run test:run`.

---

## 2. Ranh giới trung thực (Hạng mục chưa kiểm chứng trên môi trường live)
Các hạng mục cần tài khoản/hạ tầng thực tế bên ngoài **chưa được thực thi từ môi trường cục bộ** và được ghi nhận trung thực là `NOT_RUN`:
- Áp dụng thực tế migration `0008` và tùy chọn `0009` lên Supabase Production `owocufgyidzxssqkwyad`.
- Đồng bộ biến môi trường và redeploy trên Vercel Production (`https://ntrip-virid.vercel.app`).
- Kiểm thử E2E thật trên Production cho đăng ký/đăng nhập/xác thực email/quên mật khẩu Supabase Auth và gửi email Resend.
- Kiểm thử giao dịch sandbox/thật PayOS và callback webhook trên URL HTTPS thật.
- Kiểm thử hiển thị thực tế trên trình duyệt Chrome/Safari sau khi deploy.

Chi tiết từng bước xem tại `docs/NTRIP_V9_ACCEPTANCE_TEST.md`, `docs/NTRIP_V9_SERVICE_SETUP.md` và `docs/NTRIP_V9_GO_LIVE_CHECKLIST.md`.
