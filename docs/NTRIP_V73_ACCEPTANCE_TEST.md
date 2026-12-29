# NTrip V7.3.0 / V7.3.1 — Ma trận nghiệm thu (Acceptance Test)

- **Phiên bản mã nguồn đã kiểm chứng**: `7.3.0` (`ntrip-static-v730`)
- **Nguyên tắc báo cáo**: Phân tách rõ hạng mục **PASS cục bộ** và hạng mục **NOT_RUN / cần môi trường thật** (Vercel, Supabase Production, SMTP, PayOS). Không ghi nhận PASS giả cho các luồng chưa chạy trên hệ thống thật.

---

## 1. Kết quả kiểm chứng tự động cục bộ (PASS)

| Hạng mục | Lệnh / Bộ kiểm tra | Kết quả thực tế |
| --- | --- | --- |
| Build Production | `vite build` (`compile_applet`) | **PASS** — biên dịch thành công |
| TypeScript Strict Check | `tsc --noEmit` (`lint_applet`) | **PASS** — 0 lỗi |
| Quét bí mật | `npm run check:secrets` | **PASS** — 0 credentials hardcode trong `src/`, `api/`, `server/`, `supabase/` |
| Đồng bộ phiên bản & SW | `npm run check:version` | **PASS** — `v7.3.0 \| SW=ntrip-static-v730 \| footer="NTrip v7.3.0"` |
| Cân bằng 4 ngôn ngữ | `npm run check:i18n` | **PASS** — 2,361 keys đồng bộ trên `vi`, `en`, `zh`, `ja` (2,018 static `t()` keys, 0 rỗng) |
| Kiểm tra hardcoded Vietnamese | `npm run check:hardcoded-i18n` | **PASS** — 83 file TSX đã quét, 0 vi phạm rò rỉ |
| Chất lượng dữ liệu chuẩn | `npm run check:data` | **PASS** — 50 điểm đến + 2,400 dịch vụ = 2,450 bản ghi hợp lệ (0 lỗi) |
| Toàn bộ unit & integration tests | `npm run test:run` (38 suites) | **PASS** — exit code `0` |
| Suite bảo mật & Production V7.3.0 | `src/tests/ntripV730.test.ts` | **PASS** — `8/8` bài kiểm tra đạt |

Chi tiết 8/8 bài kiểm tra `ntripV730.test.ts`:
1. Đồng bộ phiên bản `7.3.0` và SW cache `ntrip-static-v730` — **PASS**.
2. Cô lập môi trường `PRODUCTION` khỏi dữ liệu Demo và phát hiện `ENVIRONMENT_MODE_MISMATCH` — **PASS**.
3. `serverEnv.ts` không còn fallback cứng `ntrip-virid.vercel.app` — **PASS**.
4. Dọn chọn lọc Demo storage giữ nguyên `sb-*-auth-token`, `locale`, `currency` — **PASS**.
5. 6 API nhạy cảm fail-closed trả `401` khi thiếu token ở `PRODUCTION` — **PASS**.
6. Migration `0008` khóa 4 RPC đặc quyền chỉ cho `service_role` và có `ntrip_guard_user_role_insert` — **PASS**.
7. Không còn nhãn trộn `({locale.toUpperCase()})`, `Demo Transaction`, banner PWA hardcode tiếng Việt hay thông điệp Role Switcher — **PASS**.
8. Chặn open redirect, đủ các hàm Auth trong `supabaseAuthClient.ts`, không ghi token vào `localStorage`, server chỉ đọc `app_metadata` — **PASS**.

---

## 2. Hạng mục chưa chạy trên hạ tầng thật (NOT_RUN — Yêu cầu cấu hình ngoài)

| Hạng mục | Trạng thái | Điều kiện để kiểm thử thật |
| --- | --- | --- |
| Deploy V7.3.0 lên Vercel Production & kiểm tra `/build-meta.json`, `/sw.js`, `/api/v5/health` | **NOT_RUN** | Push/deploy mã nguồn V7.3.0 lên Vercel và đồng bộ biến môi trường Production |
| Đăng ký, xác thực email, đăng nhập, quên/đổi mật khẩu bằng tài khoản Supabase thật | **NOT_RUN** | Bật `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_ENABLE_REAL_AUTH=true` + cấu hình SMTP/Redirect URLs trên Supabase `owocufgyidzxssqkwyad` |
| Kiểm chứng `0008` RLS & quyền `EXECUTE` trên database Production thật | **NOT_RUN** | Áp dụng `0008_ntrip_v730_auth_rbac_rpc_hardening.sql` trên Supabase và chạy truy vấn kiểm tra với role `anon`, `authenticated`, `service_role` |
| Kiểm thử Playwright trên URL Vercel Production sau khi deploy V7.3.0 | **NOT_RUN** | Chờ hoàn tất deploy V7.3.0 và cấu hình Production |
| Gửi email giao dịch qua Resend | **DISABLED / NOT_RUN** | Cố ý tắt (`ENABLE_REAL_EMAIL=false`) cho tới khi xác minh domain gửi |
| Thanh toán & webhook thật qua PayOS | **DISABLED / NOT_RUN** | Cố ý tắt (`ENABLE_REAL_PAYMENTS=false`) cho tới khi có phê duyệt thương mại |
| Đăng nhập Google OAuth | **DISABLED / NOT_RUN** | Chỉ hiển thị nút khi đặt `VITE_ENABLE_GOOGLE_OAUTH=true` và cấu hình OAuth Client trên Supabase |
