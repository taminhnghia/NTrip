# NTRIP V8.0 UNIFIED — FINAL ACCEPTANCE & INTEGRATION STATUS REPORT

## Trạng thái tích hợp trung thực (Grand Final Hardening)
- **Repository chính**: `https://github.com/taminhnghia/NTrip.git` (remote HEAD đã xác minh: `62b4b754bf5fdcae658e7596f889d7cb48aaf927`)
- **Nguồn hợp nhất**: `https://github.com/taminhnghia/NTrip-Pro.git` (`b9fd21c751d5b16f1ff458fd5ff186810f8d108f`, v1.9.2 — không chỉnh sửa, không xóa)
- **Tên miền thương mại chính thức (đã xác nhận)**: `https://ntrip.asia` (giữ `noindex, nofollow` trong toàn bộ thời gian kiểm thử)
- **Trạng thái nền tảng**: **EXPERIENCE READY (Local Verified)** · **LIVE PILOT: CONFIGURATION REQUIRED** · **COMMERCIAL: LOCKED**

## Những gì đã thực sự hoàn thành và kiểm chứng cục bộ
- **Chống tạo rác artifact**: Đã xóa `test-results/` cục bộ và bổ sung `test-results/`, `playwright-report/`, `blob-report/`, `public/assets/aistudio/Paste_*` vào `.gitignore`.
- **HMAC-SHA256 thật & chống replay bền vững (`/api/v8/integration/v1-2`)**:
  - Ký & xác minh HMAC-SHA256 thật với JSON chuẩn hóa (`canonicalizePayloadV12`), so sánh `crypto.timingSafeEqual`, cửa sổ thời gian `±300s`.
  - Fail-closed `503 SERVICE_NOT_CONFIGURED` ở `PRODUCTION` khi thiếu `NTRIP_INTEGRATION_HMAC_SECRET` hoặc thiếu DB replay bền vững.
  - Bổ sung migration cộng thêm không phá hủy `supabase/migrations/0011_ntrip_v80_hardening_replay_and_isolation.sql` chứa index `idx_ntrip_inbox_received_at` và RPC `ntrip_record_integration_webhook_atomic` khóa quyền chỉ cho `service_role`.
- **Đồng bộ chế độ & domain (`https://ntrip.asia`)**: `/api/v8/platform-status` trả `officialDomain: 'https://ntrip.asia'`, `indexingEnabled: false`, `operatingMode` đồng bộ, `integrationHmacConfigured`, và `replayProtectionMode`.
- **Business Local OS (`/business`) giao dịch thật (cô lập synthetic)**:
  - `postRoomFolioCharge()` có `idempotencyKey` chống ghi trùng công nợ phòng.
  - `splitBillExactVnd()` chia hóa đơn số nguyên VND khớp tổng tuyệt đối.
  - `bookSpaAppointment()` kiểm tra xung đột cả kỹ thuật viên lẫn phòng bằng `checkHalfOpenAvailability()`.
  - `checkInWorkshopSeat()` giới hạn chặt không vượt số vé đã đặt.
  - Sổ cái chỉ ghi thêm (`SYNTHETIC_EXPERIENCE`) và xuất CSV thật.
- **6 ngôn ngữ đầy đủ & lưu bền vững**: `vi-VN`, `en`, `zh-CN`, `ja-JP`, `ko-KR`, `es-419` đạt 100% parity khóa trên `V8_I18N` và lưu qua `ntrip_v8_locale`.
- **Chống đặt trùng (Concurrency)**: Kiểm chứng 20 yêu cầu đặt chồng lấp đồng thời vào sức chứa 2 chỉ chấp nhận tối đa 2.

## Bằng chứng 24 cổng kích hoạt thương mại (G01–G24)
- **VERIFIED_LOCAL (8/24)**: `G01`, `G05`, `G09`, `G12`, `G13`, `G19`, `G20`, `G24`.
- **CONFIGURATION_REQUIRED (9/24)**: `G02`, `G03`, `G04`, `G06`, `G11`, `G15`, `G16`, `G17`, `G23`.
- **OWNER_APPROVAL_REQUIRED (7/24)**: `G07`, `G08`, `G10`, `G14`, `G18`, `G21`, `G22`.

## Rào cản môi trường (cần chủ sở hữu thực hiện ngoài container)
- Không có thư mục `.git` và không có token GitHub/Vercel/Supabase trong môi trường làm việc này -> chưa thể tự tạo nhánh, mở PR, kích hoạt lại GitHub Actions CI `52491407447`, chạy migration `0008`/`0009`/`0010`/`0011` trên Supabase live hoặc redeploy Vercel.
- Thanh toán thật (`ENABLE_REAL_PAYMENTS=false`), email thật (`ENABLE_REAL_EMAIL=false`), SEO indexing (`noindex, nofollow`), và kích hoạt thương mại vẫn **ĐANG KHÓA**.
