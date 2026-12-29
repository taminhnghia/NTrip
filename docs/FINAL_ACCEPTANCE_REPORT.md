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

## Bằng chứng Final Localization, Mobile & Release Closure
- **Remote HEAD đã xác minh**: `9f17d01448377842e8691e72ffe2b28e7f08bf7c` (CI trước đó: `52499410377`, `52504766767`).

### 1. Độ phủ 6 ngôn ngữ trung thực (`scripts/report-six-locale-coverage.ts`)
- **V8.0 Unified & Business Local OS (51 khóa)**: `vi-VN`, `en`, `zh-CN`, `ja-JP`, `ko-KR`, `es-419` đạt **51/51 (100.0%, missing=0)**.
- **Từ điển cốt lõi 4 workspace (2.462 khóa)**:
  - `vi-VN`, `en`, `zh-CN`, `ja-JP`: **2.462/2.462 (100.0%, missing=0)** — kiểm chứng `check:i18n` & `check:hardcoded-i18n` (**91 tệp TSX gồm cả `src/layouts/`**, 0 rò rỉ).
  - `ko-KR` & `es-419`: **144/2.462 (5.8%, còn thiếu 2.318 khóa/ngôn ngữ)** — bản dịch gốc thực tế trong `src/core/v8/coreSixLocaleOverlay.ts` (không chèn tiếng Anh giả để che khóa thiếu).

### 2. Tối ưu bundle thực tế (Trước → Sau — `vite.config.ts`)
- **Chunk chính (`index-*.js`)**: **`1.2M` (~1.228 KB) → `564K`** (**giảm >53%**).
- **Đã tách chunk có thể cache riêng**: `catalog-data` (`383K`), `leaflet-vendor` (`237K`), `locale-vi` (`125K`), `locale-ja` (`120K`), `locale-en` (`105K`), `locale-zh` (`102K`).
- **Số đo offline Chromium cục bộ**: `DCL=257ms → 236ms`, `Load=257ms → 236ms`. Tổng transfer toàn bộ chunk ban đầu vẫn khoảng `2.36 MB` (do `src/locales/index.ts` còn import đồng bộ 4 ngôn ngữ để tương thích API cũ).
- **Lighthouse CLI**: `NOT_INSTALLED` trong container này (không bịa điểm số).

### 3. Ma trận kiểm thử trình duyệt & API/Giao dịch thật
- **Layout smoke Chromium headless (`scripts/verify-mobile-matrix.mjs`)**:
  - **12/12** kích thước trên `/vi` (`320`–`1920px` + ngang `844×390`): `overflow=0px`, `headerOverflow=0px`.
  - **11/11** tuyến ở `360px` trên cả **4 workspace** (`/vi`, `/vi/discover`, `/vi/map`, `/vi/cart`, `/vi/login`, `/vi/planner`, `/vi/my-bookings`, `/vi/business`, `/vi/partner`, `/vi/unified`, `/vi/admin`): `overflow=0px`, `header=0px`.
  - **6/6** lần chuyển ngôn ngữ ở `390px /vi/unified`: `overflow=0px`, lưu bền vững `ntrip_v8_locale`.
  - *Chưa kiểm chứng WebKit, Firefox, thiết bị vật lý thật trong container này.*
- **API & giao dịch thật (`src/tests/ntripV80ApiTransactions.test.ts` — suite thứ 42, không mock 200)**:
  - **4/4 PASS**: HMAC âm tính, giả lập lỗi Supabase RPC `500 → 503 fail-closed`, replay RPC `409`, checkout/voucher/PayOS/geocode/route/service-health ở `PRODUCTION`, phân giải `canonicalCatalogService`, giao dịch đa ngành Business Local OS & cô lập tenant (`TENANT_MISMATCH`).
- **Toàn bộ kiểm thử tự động**: **42/42 suite PASS** (`ntripV80Unified.test.ts`: 12/12, `ntripV80ApiTransactions.test.ts`: 4/4).

### 4. Khôi phục CI Deployment Metadata Check & Đối soát Migration
- **Nguyên nhân gốc CI `52499410377` / `52504766767`**: `.github/workflows/ci-e2e.yml` ép cứng `CUR_ENV=PUBLIC_DEMO` và ép commit nhánh chưa merge phải khớp trên production. Đã sửa để tách chế độ `preview`/`live-readiness`, nhận `expected_env` (`PUBLIC_DEMO`, `PRODUCTION`, `STAGING`, `ANY`), hỗ trợ `https://ntrip.asia`, `https://www.ntrip.asia`, và `https://ntrip-virid.vercel.app`, đồng thời thêm `check:hardcoded-i18n` và `report-six-locale-coverage.ts` vào CI.
- **Đối soát migration không phá hủy**: Đã tạo `supabase/MIGRATION_RECONCILIATION_0008_0011.sql` (chỉ `SELECT`, không thay đổi dữ liệu live) để TIM rà soát trước khi duyệt chạy `0008`–`0011`.
- **Trạng thái khóa an toàn**: Thanh toán thật (`ENABLE_REAL_PAYMENTS=false`), email thật (`ENABLE_REAL_EMAIL=false`), SEO indexing (`noindex, nofollow`), chi trả đối tác và kích hoạt thương mại vẫn **ĐANG KHÓA**.


