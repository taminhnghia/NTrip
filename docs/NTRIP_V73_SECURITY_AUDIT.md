# NTrip V7.3.0 / V7.3.1 — Báo cáo kiểm toán bảo mật & RBAC

- **Phiên bản**: `7.3.0`
- **Phạm vi**: Xác thực, phân quyền RBAC, bảo vệ API Production, lưu trữ token, migration `0008` và chống leo thang đặc quyền.

---

## 1. Xác thực & chống leo thang đặc quyền

- **Nguồn sự thật duy nhất cho quyền hạn**: `server/lib/auth.ts` chỉ đọc vai trò từ `app_metadata.role` (do server quản lý qua Supabase Auth), **không bao giờ tin cậy `user_metadata.role`** hay role do client gửi lên.
- **Đăng ký mới**: `signUpWithEmail()` trong `src/services/supabaseAuthClient.ts` chỉ tạo vai trò `customer`/`traveller`, điểm thưởng khởi đầu `0`. Không có bất kỳ form hay API public nào cho phép người dùng tự cấp `admin` hoặc `super_admin`.
- **Ánh xạ vai trò phía UI (`src/pages/AuthPages.tsx`)**: Khớp chặt với kiểu `UserRole` hiện hữu (`support` -> `'support'`, `partner_owner`/`partner_staff`/`partner` -> `'partner_applicant'`, mặc định `'traveller'`).
- **Bảo vệ Route Quản trị**: `/admin` được bọc bởi `<AdminRouteGuard>`, xác minh phiên thật với máy chủ trước khi hiển thị nội dung quản trị.
- **Loại bỏ Role Switcher khỏi Production**: Toàn bộ giao diện chuyển vai trò Demo trong `AccountPages.tsx`, `CreatorPages.tsx` và `AdminPortalPage.tsx` bị vô hiệu hóa khi `!APP_CONFIG.allowDemoData`.

---

## 2. Xử lý token, chuyển hướng và phiên làm việc

- **Lưu trữ Access Token**: `src/services/supabaseAuthClient.ts` giữ JWT access token **strictly trong bộ nhớ JS** (đã xác minh tự động: 0 lời gọi `localStorage.setItem` trong adapter auth).
- **Xử lý Callback URL**: `consumeAuthCallbackFromHash()` xóa hash chứa token khỏi thanh địa chỉ bằng `window.history.replaceState` ngay sau khi đọc.
- **Chống Open Redirect**: `isSafeInternalRedirect()` từ chối `//evil.example`, `https://evil.example`, `/\evil` và chỉ chấp nhận đường dẫn nội bộ hợp lệ bắt đầu bằng `/`.
- **Đăng xuất an toàn**: Gọi `signOutSession()`, xóa state cá nhân trong store, không bao giờ tự động đăng nhập lại tài khoản Demo.
- **Dọn dữ liệu Demo an toàn**: `purgeDemoStorageSelective()` không chạm tới khóa `sb-*-auth-token` / `sb-*-code-verifier` của Supabase Auth thật.

---

## 3. Bảo vệ API Serverless ở chế độ Production (Fail-Closed)

Tất cả route nhạy cảm đã được kiểm thử tự động trong `src/tests/ntripV730.test.ts` ở chế độ `NTRIP_ENV=PRODUCTION` không kèm token và đều trả về **`401 Unauthorized`**:

| Route | Phương thức | Kết quả không token (`PRODUCTION`) |
| --- | --- | --- |
| `/api/v5/quotes` | `POST` | `401` |
| `/api/v5/holds` | `POST` | `401` |
| `/api/v6/control-center` | `GET` | `401` |
| `/api/v6/marketing/preview` | `POST` | `401` |
| `/api/v5/notifications/send` | `POST` | `401` |
| `/api/v6/bi/metrics` | `GET` | `401` |

Các route `quotes`, `holds` đồng thời kiểm tra cấu hình DB (`503 SERVICE_NOT_CONFIGURED`) nếu `enableRealDatabase` chưa bật trong Production.

---

## 4. Migration `0008` — Đồng bộ khóa 4 RPC đặc quyền & RLS

File: `supabase/migrations/0008_ntrip_v730_auth_rbac_rpc_hardening.sql` (an toàn, idempotent, **không xóa dữ liệu**):

1. Thu hồi toàn bộ quyền từ `PUBLIC`, `anon`, `authenticated` và chỉ cấp `EXECUTE` cho `service_role` trên đúng chữ ký 4 RPC đã vá trên Production:
   - `public.ntrip_create_hold_atomic(uuid,uuid,timestamptz,timestamptz,text,integer)`
   - `public.ntrip_earn_reward_points_atomic(uuid,text,integer,uuid,text)`
   - `public.ntrip_record_payment_webhook_atomic(text,bigint,bigint,text,boolean,jsonb)`
   - `public.ntrip_redeem_promotion_atomic(text,uuid,uuid,bigint)`
2. Trigger `ntrip_guard_user_role_insert()` chặn thao tác `INSERT` tự đặt vai trò khác `'customer'` trừ `service_role` hoặc `postgres`.
3. Cập nhật policy `users_update_own` trên `ntrip_users` để ngăn người dùng tự sửa cột `role` và `email_verified`.
4. Bật RLS và siết quyền đọc trên `ntrip_reward_points_ledger` (chính chủ hoặc admin) và `ntrip_payment_webhook_events` (chỉ admin hoặc finance).

---

## 5. Quét bí mật & lỗ hổng phụ thuộc

- `npm run check:secrets` -> **0 thông tin đăng nhập / khóa bí mật hardcode** trong `src/`, `api/`, `server/`, `supabase/`.
- Các khóa server-side (`SUPABASE_SERVICE_ROLE_KEY`, `PAYOS_*`, `RESEND_API_KEY`, `VOUCHER_SIGNING_SECRET`, `CRON_SECRET`) không có tiền tố `VITE_`.

---

## 6. Kiểm tra runtime Production còn chờ thực hiện trực tiếp

- [ ] Xác nhận trực tiếp trên Supabase `owocufgyidzxssqkwyad` rằng 4 RPC ở mục 4 không còn quyền `EXECUTE` cho `anon`/`authenticated` sau khi áp dụng `0008`.
- [ ] Kiểm tra đăng nhập hai tài khoản thật khác nhau (customer vs admin) để xác nhận `users_update_own`, `rewards_ledger_select_own`, và `webhook_events_admin_read` chặn truy cập chéo ở tầng PostgreSQL.
- [ ] Kiểm thử live tốc độ giới hạn (rate limit), CORS với domain chính thức và PayOS webhook signature khi mở thanh toán.
