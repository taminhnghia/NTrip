# NTRIP V8.0 UNIFIED — FINAL ACCEPTANCE & INTEGRATION STATUS REPORT

## Trạng thái tích hợp trung thực (Grand Final Hardening)
- **Repository chính**: `https://github.com/taminhnghia/NTrip.git` (remote HEAD mới nhất đã xác minh: `6541262669138c40a9ed2c11b59e66e04ca2b9ec`, CI `52506532475`; trước đó: `9f17d014...` / `62b4b754...`)
- **Nguồn hợp nhất**: `https://github.com/taminhnghia/NTrip-Pro.git` (`b9fd21c751d5b16f1ff458fd5ff186810f8d108f`, v1.9.2 — không chỉnh sửa, không xóa)
- **Tên miền thương mại chính thức (đã xác nhận)**: `https://ntrip.asia` (alias `https://www.ntrip.asia`, pilot fallback `https://ntrip-virid.vercel.app`; giữ `noindex, nofollow` trong toàn bộ thời gian kiểm thử)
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
- **Nguyên nhân gốc CI `52499410377` / `52504766767` / `52506532475`**: `.github/workflows/ci-e2e.yml` trước đó ép cứng `CUR_ENV=PUBLIC_DEMO` và ép commit nhánh chưa merge phải khớp trên production. Đã sửa để tách chế độ `preview`/`live-readiness`, loại bỏ chấp nhận `expected_env=ANY` cho production (mặc định `PRODUCTION` khi `BASE_URL` chứa `ntrip.asia`, ngược lại `PUBLIC_DEMO`), in rõ `Deployed Commit` vs `Candidate Commit`, thêm `check-i18n-six.ts`, `check:hardcoded-i18n`, `report-six-locale-coverage.ts` và job **`node24_compat`** chạy trên Node.js 24.
- **Đối soát migration không phá hủy**: Đã hoàn thiện `supabase/MIGRATION_RECONCILIATION_0008_0011.sql` (chỉ `SELECT`, bổ sung truy vấn RLS bảng public & `storage.buckets`) và gói phê duyệt một lần `docs/ONE_TIME_SETUP.md` (dự án `owocufgyidzxssqkwyad`, sao lưu, thứ tự chạy `0008`–`0011`, danh sách biến môi trường không kèm secret, thứ tự ký HMAC v1.2.0, cấu hình tên miền & rollback).
- **Trạng thái khóa an toàn**: Thanh toán thật (`ENABLE_REAL_PAYMENTS=false`), email thật (`ENABLE_REAL_EMAIL=false`), SEO indexing (`noindex, nofollow`), chi trả đối tác và kích hoạt thương mại vẫn **ĐANG KHÓA**.

## Bằng chứng Grand Final Closure – Release Candidate
- **HMAC-SHA256 v1.2.0 gia cố envelope (`api/v8/integration/v1-2.ts`)**: Ràng buộc đầy đủ 7 trường bảo mật vào chuỗi ký: `timestampEpochSec.nonce.eventId.sourceSystem.idempotencyKey.tenantId.canonicalJsonPayload`.
- **Kiểm thử chống replay & giả mạo (`src/tests/ntripV80ApiTransactions.test.ts` — 4/4 PASS)**:
  - Chặn giả mạo `sourceSystem`, `tenantId`, `idempotencyKey` → `401 PAYMENT_SIGNATURE_INVALID`.
  - **5 yêu cầu replay nonce đồng thời** vào store nguyên tử giả lập → đúng **1× `200`, 4× `409`**.
  - **Giả lập khởi động lại server** (`__resetDemoReplayCacheForTests()`) vẫn chặn replay qua store bền vững → `409`.
  - Lỗi Supabase RPC `500` → `503` fail-closed.
- **Nạp ngôn ngữ động & cổng chống dịch giả**:
  - Thêm `src/locales/loader.ts` nạp chunk theo yêu cầu (`vi`, `en`, `zh`, `ja`) có cache.
  - Thêm `scripts/check-i18n-six.ts` (hỗ trợ `--strict-six`): xác minh `V8_I18N` 6 ngôn ngữ `51/51`, phát hiện và chặn bản dịch sao chép tiếng Anh giả (**`0` bản sao giả** trên `ko-KR` và `es-419`; `es-419` `mkt.tabTour` chuẩn hóa thành `'Recorridos'`, miễn trừ duy nhất nhãn sản phẩm `NAVI`, `Business Local OS`, `NTRIP V8.0 Unified`, `Reels`).
  - Độ phủ trung thực: `V8_I18N` **51/51 (100%)** cả 6 ngôn ngữ; từ điển cốt lõi 4 workspace: `vi/en/zh/ja` **2.462/2.462 (100%)**, `ko-KR` & `es-419` **144/2.462 (5,8%, còn thiếu 2.318 khóa/ngôn ngữ)**.
- **Số đo raw & gzip mới nhất (`dist/assets`)**:
  - `index-DcSkPmXE.js`: **`563.1KB raw / 123.0KB gz`** (từ `~1.228KB` ban đầu, giảm >53%).
  - `index-C5yVikW1.css`: `105.8KB raw / 15.9KB gz`
  - Chunk tách cache: `catalog-data` `382.2KB / 114.1KB gz`, `leaflet-vendor` `236.6KB / 53.2KB gz`, `v8-core` `58.5KB / 19.6KB gz`, `locale-vi` `124.9KB / 39.0KB gz`, `locale-ja` `119.9KB / 40.2KB gz`, `locale-en` `104.5KB / 35.1KB gz`, `locale-zh` `101.9KB / 38.7KB gz`.
  - Lazy map engine: `maplibre-gl` `1237.2KB raw / 289.6KB gz` (+ worker `.mjs` `495.0KB raw / 141.9KB gz`).
  - Tổng toàn bộ `dist/assets`: **`6498.9KB raw / 1524.5KB gz`**.
- **Kết quả kiểm tra cục bộ mới nhất (exit code `0`)**: `npm run lint` (`tsc --noEmit`), `compile_applet` (build Vite), `check-i18n-six.ts`, `report-six-locale-coverage.ts`, `check:secrets`, `check:version`, `check:i18n`, `check:hardcoded-i18n`, `check:data`, và **42/42 test suite** (`ntripV80Unified.test.ts` 12/12, `ntripV80ApiTransactions.test.ts` 4/4).
- **Rào cản trung thực chưa thể đóng trong container**:
  1. Không có thư mục `.git` và không có token GitHub/Vercel/Supabase → chưa thể tạo branch/PR, chạy CI GitHub `52506532475`, chạy migration `0008`–`0011` trên Supabase live, hay deploy Vercel.
  2. Chưa có kết nối Postgres live trong container → kiểm thử lưu bền vững/đồng thời mới chạy trên mô phỏng nguyên tử, chưa nghiệm thu trên DB thật.
  3. Container chạy Node `v22.24.0` (job `node24_compat` đã cấu hình trên CI, chưa chạy cục bộ).
  4. Chỉ có Chromium headless shell → chưa nghiệm thu WebKit, Firefox, thiết bị vật lý thật và chưa có `lighthouse` CLI.
  5. Còn thiếu **2.318 khóa gốc × 2 ngôn ngữ** (`ko-KR` & `es-419` = 4.636 chuỗi) trong từ điển 4 workspace; cần hoàn tất bản dịch thật trước khi bật `--strict-six`.
