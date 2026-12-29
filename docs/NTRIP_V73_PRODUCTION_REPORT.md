# NTrip V7.3.0 / V7.3.1 — Báo cáo hoàn thiện Production

- **Phiên bản**: `7.3.0` (`ntrip-static-v730`)
- **Phạm vi**: NTRIP V7.3 (Production Finalization & Commercial Readiness) + V7.3.1 (Complete Authentication & Account Experience)
- **Dự án Supabase Production**: `owocufgyidzxssqkwyad` (độc lập hoàn toàn với NTrip Pro)
- **Trạng thái thanh toán & email thật**: **Đang tắt** (`ENABLE_REAL_PAYMENTS=false`, `ENABLE_REAL_EMAIL=false`)
- **Trạng thái SEO khi kiểm thử**: **Giữ `noindex, nofollow`** trong `index.html`

---

## 1. Phân tích nguyên nhân gốc rễ (P0 Root Cause Analysis)

Trước V7.3, giao diện vẫn hiển thị tài khoản `Minh Anh (Demo)`, điểm thưởng Demo (`1250`), nút `Reset Demo` và bộ chuyển đổi vai trò Demo (`Role Switcher`) ngay cả khi Backend chạy `PRODUCTION`, vì các nguyên nhân sau:

1. **`src/config/appConfig.ts`**: Cờ `ENABLE_DEMO_*` trước đó bật mặc định mà không khóa cứng khi `VITE_APP_MODE=PRODUCTION` hoặc `VITE_ALLOW_DEMO_DATA=false`.
2. **`src/stores/useNTripStore.ts`**: Khởi tạo cứng `INITIAL_USER` (`demo-user-1`, `Minh Anh (Demo)`, `rewardsPoints: 1250`, `isSignedIn: true`) và tự động lưu vào `localStorage` (`ntrip-demo-store-v2`).
3. **`src/stores/useNTripV2Store.ts` / `useNTripV35Store.ts` / `useNTripV6Store.ts`**: Seed sẵn thông báo mẫu, điểm thưởng chào mừng `500`, gift card mẫu và hàm đăng nhập Demo mà chưa kiểm tra `APP_CONFIG.allowDemoData`.
4. **Dữ liệu lưu cũ trên trình duyệt**: Không có bước dọn chọn lọc các khóa Demo cũ trước khi React/Zustand khởi tạo.
5. **Giao diện Tài khoản & Quản trị**: `AccountPages.tsx` luôn hiển thị `<select>` chuyển vai trò Demo, nút Reset Demo và nhãn trộn ngôn ngữ `Trips (VI)`, `Bookings (VI)` (`{path.slice(1)} ({locale.toUpperCase()})`). `AdminPortalPage.tsx` có luồng fallback im lặng về dữ liệu Demo khi API live lỗi.

---

## 2. Những thay đổi cốt lõi đã thực hiện

### 2.1 Đồng bộ cấu hình môi trường Frontend / Backend
- **`src/config/appConfig.ts`**:
  - Bổ sung `DataMode` (`demo` | `live`), `isProduction`, `allowDemoData`, `hasClientSupabaseEnv` và helper `evaluateUnifiedClientMode()`.
  - Khi `VITE_APP_MODE=PRODUCTION`, hệ thống **luôn khóa cứng** `dataMode='live'`, `allowDemoData=false`, tắt toàn bộ cờ `ENABLE_DEMO_*`, bất kể `VITE_DATA_MODE` hay `VITE_ALLOW_DEMO_DATA` bị cấu hình nhầm.
  - Bỏ fallback domain cứng `ntrip-virid.vercel.app` trong runtime; ưu tiên `VITE_SITE_URL`, sau đó `window.location.origin`.
- **`src/config/serverEnv.ts`**:
  - Phát hiện xung đột môi trường `ENVIRONMENT_MODE_MISMATCH` giữa `NTRIP_ENV` và `VITE_APP_MODE`.
  - Khóa cứng `allowDemoData=false` trong `PRODUCTION` hoặc khi `ALLOW_DEMO_DATA=false` / `VITE_DATA_MODE=live`.
  - `resolveAppUrl()` đọc `SITE_URL` / `APP_URL` / `VITE_SITE_URL` / `VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL` (không hardcode `ntrip-virid.vercel.app`).

### 2.2 Loại bỏ hoàn toàn dữ liệu Demo khỏi Production
- **Tạo mới `src/utils/demoStorageGuard.ts`** và gọi `purgeDemoStorageIfDisallowed()` đồng bộ trong `src/main.tsx` trước khi mount ứng dụng.
- Xóa **chọn lọc** chỉ các khóa Demo NTrip (`ntrip-v2-store-v1`, `ntrip-v35-store-v1`, `ntrip-v6-commercial-demo`, `ntrip-flex-stay-store-v1`, `ntrip-marketplace-store-v1`) và làm sạch hồ sơ Demo bên trong `ntrip-demo-store-v2`.
- **Bảo toàn tuyệt đối** phiên Supabase Auth thật (`sb-*-auth-token`, `sb-*-code-verifier`), ngôn ngữ (`locale`), tiền tệ (`currency`) và toàn bộ dữ liệu danh mục chuẩn (`50` điểm đến + `2,400` dịch vụ).
- Khóa toàn bộ 4 Zustand store (`useNTripStore`, `useNTripV2Store`, `useNTripV35Store`, `useNTripV6Store`): khách chưa đăng nhập có `rewardsPoints: 0`, `role: 'guest'`, `isSignedIn: false`; vô hiệu hóa `switchDemoRole`, `toggleSignIn`, `signInDemoCustomer`, `resetAllDemoData`, `resetV2`, `resetV35`, `resetV6` khi `!APP_CONFIG.allowDemoData`.
- Ẩn hoàn toàn nút Reset Demo ở footer (`AppLayout.tsx`), trang Tài khoản (`AccountPages.tsx`), trình hướng dẫn kích hoạt dịch vụ (`ServiceActivationWizard.tsx`) và trang Quản trị (`AdminPortalPage.tsx`) khi ở chế độ Production.
- Trong `AdminPortalPage.tsx`, hiển thị rõ banner lỗi API live khi `/api/v6/control-center` thất bại thay vì âm thầm chuyển sang dữ liệu Demo.

### 2.3 Xác thực thật & trải nghiệm tài khoản (V7.3.1)
- **Mở rộng `src/services/supabaseAuthClient.ts`**:
  - Giữ access token **chỉ trong bộ nhớ JS** (không ghi token thô vào `localStorage`).
  - Hỗ trợ đầy đủ: `signUpWithEmail`, `signInWithEmail`, `signOutSession`, `requestPasswordRecovery`, `resendVerificationEmail`, `updatePassword`, `consumeAuthCallbackFromHash` (xóa hash URL sau khi xử lý), `fetchCurrentSessionUser` (`/api/v5/auth/session`), `isGoogleOAuthConfigured`, `isSafeInternalRedirect`, `requestAccountDataExport`, `requestAccountDeletion`.
- **Tạo mới `src/pages/AuthPages.tsx`** và đăng ký route đầy đủ trong `src/App.tsx`:
  - `/login`, `/register`, `/forgot-password`, `/reset-password`, `/auth/callback`, `/account`, `/account/settings`, `/account/security` (giữ tương thích `/profile`).
  - Bảo vệ `/admin` bằng `<AdminRouteGuard>`.
  - Form đăng ký gồm họ tên, email, số điện thoại tùy chọn, mật khẩu, xác nhận mật khẩu, đồng ý điều khoản và chính sách bảo mật; mặc định vai trò `traveller` / `customer` và `0` điểm thưởng.
  - Đăng nhập chỉ hiển thị nút Google OAuth khi `VITE_ENABLE_GOOGLE_OAUTH === 'true'`; kiểm tra an toàn đường dẫn chuyển hướng nội bộ (`next`).
- **Cập nhật Global Navigation (`src/layouts/AppLayout.tsx`)**:
  - Chưa đăng nhập: hiển thị nút **Đăng nhập** và CTA chính **Đăng ký** rõ ràng.
  - Đã đăng nhập: hiển thị Avatar + tên thật + menu tài khoản (`Account Center`, `Trips`, `Settings`, `Security`, `Sign Out`). Không hiển thị Role Switcher.
  - Trang `AccountPages.tsx` bổ sung khu vực đăng ký hợp tác thống nhất (Đối tác lưu trú, Tour, Nhà hàng/Cà phê, Di chuyển, Dịch vụ, Creator, Affiliate) trên cùng một tài khoản NTrip.

### 2.4 Chuẩn hóa 4 ngôn ngữ thuần (`VI`, `EN`, `ZH`, `JA`)
- Bổ sung namespace `v73` cân đối hoàn toàn trên `vi.ts`, `en.ts`, `zh.ts`, `ja.ts` (tổng **2,361 keys**, 0 key rỗng).
- Loại bỏ hoàn toàn các nhãn trộn kiểu `Trips (VI)`, `Bookings (VI)`, `Rewards (VI)`, `Messages (VI)`, `Notifications (VI)`, `Creator (VI)`, `Affiliate (VI)`, `Partner (VI)` và chuỗi `Demo Transaction`.
- Việt hóa / đa ngôn ngữ hóa banner cập nhật PWA trong `AppLayout.tsx`.

### 2.5 Đồng bộ phiên bản & tài nguyên tĩnh
- Bump phiên bản đồng bộ lên `7.3.0` (`ntrip-static-v730`) tại `package.json`, `package-lock.json`, `src/config/releaseMeta.ts`, `public/sw.js`.
- Cập nhật `.env.example` (không chứa bất kỳ secret thật nào).

---

## 3. Hạng mục còn phụ thuộc môi trường bên ngoài

1. **Cấu hình biến môi trường Production trên Vercel**: Cần đồng bộ `VITE_APP_MODE=PRODUCTION`, `VITE_DATA_MODE=live`, `VITE_ALLOW_DEMO_DATA=false`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ENABLE_REAL_AUTH=true`, `VITE_ENABLE_REAL_DATABASE=true`, `NTRIP_ENV=PRODUCTION`, `ALLOW_DEMO_DATA=false`.
2. **Áp dụng Migration `0008`**: File `supabase/migrations/0008_ntrip_v730_auth_rbac_rpc_hardening.sql` cần được chạy/xác nhận trực tiếp trên dự án Supabase `owocufgyidzxssqkwyad`.
3. **Chuyển đổi tên miền chính thức**: Các thẻ tĩnh trong `index.html` (`og:url`, `canonical`, `og:image`, `twitter:image`, JSON-LD) hiện vẫn trỏ tới `https://ntrip-virid.vercel.app/` và giữ `noindex, nofollow` trong giai đoạn kiểm thử; sẽ cập nhật khi chốt domain thương mại.
4. **Dịch vụ chưa kích hoạt**: PayOS (`ENABLE_REAL_PAYMENTS=false`) và Resend (`ENABLE_REAL_EMAIL=false`) tiếp tục tắt theo yêu cầu cho tới khi có phê duyệt thương mại.
