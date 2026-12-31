# NTRIP V8.0 UNIFIED — FINAL ACCEPTANCE & INTEGRATION STATUS REPORT

## Cập nhật mới nhất — Final Customer Zero & Production Hardening
- **Remote HEAD mới nhất đã xác minh trước phiên**: `09117f6398ae86739ab3ca56449492e4f4770dab`
- **P0 Auth, Session & RBAC**:
  - Sửa triệt để lỗi lệch `user.userId` vs `user.id` giữa `/api/v5/auth/session` và `supabaseAuthClient.ts`.
  - Hỗ trợ khôi phục/làm mới phiên an toàn qua cookie **`HttpOnly; Secure; SameSite=None; Partitioned`** (kèm bảo vệ CSRF `Origin`/`X-Requested-With`, không lưu token thô trong `localStorage`/`sessionStorage`). Hỗ trợ song song `Authorization: Bearer` cho API/tests trên `/api/v5/auth/session`, `/api/v6/control-center`, `/api/v7/service-health`, `/api/v5/account/export`, `/api/v5/account/delete`.
  - `server/lib/auth.ts` đối chiếu vai trò có thẩm quyền từ `public.ntrip_users` (qua `service_role` phía server) + `app_metadata.role`, **tuyệt đối không tin `user_metadata.role` và không hardcode email**.
  - `SessionBootstrapper` + `AdminRouteGuard` chờ khôi phục phiên từ server khi F5 / mở tab mới / vào thẳng `/vi/admin`.
  - Kiểm thử tự động `src/tests/ntripV8AuthSession.test.ts` (mocked Supabase HTTP): **7/7 PASS** (chưa kiểm chứng trực tiếp trên DB live do không có token trong container).
- **Auto User Profile Sync SQL (`supabase/USER_PROFILE_SYNC_UPGRADE/`)**:
  - Đã tạo `01_AUTO_PROFILE_SYNC.sql` (trigger idempotent + backfill an toàn, mặc định `customer`, không ghi đè `super_admin`/`admin`) và `02_ACCEPTANCE_CHECK.sql` (chỉ đọc).
  - Đã kiểm thử cô lập trên PGlite (PostgreSQL WASM): **PASS toàn bộ** (idempotent, chống nâng quyền giả mạo, đồng bộ `email_verified`, bảo toàn `super_admin`, `missing_profiles_count = 0`). **Chưa áp dụng lên DB production** — Owner cần chạy thủ công trong Supabase SQL Editor.
- **Role-aware Menu, Header & 6 Ngôn ngữ thuần**:
  - Nâng cấp menu tài khoản trong `AppLayout.tsx` hiển thị đầy đủ mục quản trị (`Quản trị hệ thống`, `Quản lý đối tác`, `Quản lý gian hàng`, `Trung tâm kiểm thử`, `Sức khỏe hệ thống`) và bộ chuyển đổi 4 không gian làm việc (`Du khách`, `Doanh nghiệp`, `Đối tác`, `Quản trị nền tảng`) cho `admin`/`super_admin`.
  - Đẩy thanh menu ngang desktop lên `xl:` để loại bỏ va chạm menu / AI / bộ chọn ngôn ngữ ở `1024px–1280px`.
  - Chuẩn hóa **2.514/2.514 khóa** trên đủ 6 ngôn ngữ (`vi-VN`, `en`, `zh-CN`, `ja-JP`, `ko-KR`, `es-419`, **100.0%**) + `V8_I18N` **51/51**; xóa nhãn `Demo` khỏi `account.rewardsPoints`, thay các chuỗi tiếng Anh còn sót trong `AccountPages.tsx`, `AuthPages.tsx`, `AppLayout.tsx` (footer & vai trò `Traveller`).
- **Customer Zero — ROAR Coffee (`src/core/v8/roarCoffeePilot.ts` & tab `ROAR Coffee (Draft)` trên `/business`)**:
  - Hồ sơ nháp đầy đủ (chi nhánh, giờ mở cửa, tọa độ OpenStreetMap, thực đơn 6 ngôn ngữ với giá số nguyên VND, mô phỏng QR Order & đặt bàn, checklist sẵn sàng). Giữ chặt `DRAFT_NOT_PUBLISHED` và `PAYMENTS OFF`.
- **Trạng thái cổng thương mại**: `ENABLE_REAL_PAYMENTS`, PayOS, kích hoạt thương mại và search indexing (`noindex, nofollow`) tiếp tục **OFF**.
- **Giới hạn môi trường**: Không có `.git` hoặc token GitHub/Vercel/Supabase trong container — Owner cần commit/push mã nguồn lên nhánh hardening, kiểm tra CI và áp dụng `supabase/USER_PROFILE_SYNC_UPGRADE/01_AUTO_PROFILE_SYNC.sql` nếu muốn bật đồng bộ hồ sơ tự động.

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

## Bằng chứng Grand Final Closure – Release Candidate (Đã cập nhật mới nhất)
- **Remote HEAD mới nhất kiểm tra qua `git ls-remote`**: `fb39d805fcbf1cfe902ecc69b39d77a530d846d1` (sau mốc `6541262669138c40a9ed2c11b59e66e04ca2b9ec`, CI `52506532475`).
- **HMAC-SHA256 v1.2.0 gia cố envelope (`api/v8/integration/v1-2.ts`)**: Ràng buộc đầy đủ 7 trường bảo mật vào chuỗi ký: `timestampEpochSec.nonce.eventId.sourceSystem.idempotencyKey.tenantId.canonicalJsonPayload`.
- **Kiểm thử chống replay & giả mạo (`src/tests/ntripV80ApiTransactions.test.ts` — 4/4 PASS)**:
  - Chặn giả mạo `sourceSystem`, `tenantId`, `idempotencyKey` → `401 PAYMENT_SIGNATURE_INVALID`.
  - **5 yêu cầu replay nonce đồng thời** vào store nguyên tử giả lập → đúng **1× `200`, 4× `409`**.
  - **Giả lập khởi động lại server** (`__resetDemoReplayCacheForTests()`) vẫn chặn replay qua store bền vững → `409`.
  - Lỗi Supabase RPC `500` → `503` fail-closed.
- **HOÀN TẤT 100% SÁU NGÔN NGỮ (`scripts/check-i18n-six.ts --strict-six` PASS)**:
  - Đã tạo đầy đủ từ điển chuẩn **`src/locales/ko.ts`** (`src/locales/ko/part1..4.ts`) và **`src/locales/es.ts`** (`src/locales/es/part1..4.ts`) — **KHÔNG** dùng overlay cục bộ hay fallback tiếng Anh.
  - **`V8_I18N` (51 khóa)**: `vi-VN`, `en`, `zh-CN`, `ja-JP`, `ko-KR`, `es-419` đạt **51/51 (100,0%, missing=0)**.
  - **Từ điển cốt lõi 4 workspace (2.462 khóa)**: `vi-VN`, `en`, `zh-CN`, `ja-JP`, **`ko-KR`**, **`es-419`** đạt **2.462/2.462 (100,0%, missing=0)** — kiểm tra 100% khóa, chuỗi rỗng, `{placeholder}` interpolation parity và chống sao chép tiếng Anh giả (**`0` bản sao giả**).
  - Tích hợp toàn bộ 6 ngôn ngữ vào **global routing** (`/vi`, `/en`, `/zh`, `/ja`, `/ko`, `/es`), **`AppLayout`** header language selector, hướng dẫn cài iOS Safari 6 ngôn ngữ, và **`useRouteSeo`** (`hreflang` cho cả `ko-KR` & `es-419`).
  - Bật **`--strict-six`** làm cổng bắt buộc trong `.github/workflows/ci-e2e.yml`.
- **True Lazy Loading & Số đo transfer thật trong Chromium (Trước → Sau)**:
  - Đã gỡ toàn bộ 6 `locale-*` khỏi `<link rel="modulepreload">` trong `dist/index.html`; `src/main.tsx` nạp trước duy nhất 1 chunk ngôn ngữ đang dùng qua `src/locales/loader.ts` + `useSyncExternalStore` trong `src/hooks/useI18n.ts` (không nháy chữ chưa dịch, giữ API `t()` đồng bộ).
  - **Số đo wire thật (gzipped offline dist, `scripts/verify-mobile-matrix.mjs`)**:
    - `/vi`: chỉ nạp **`[locale-vi-DchsTCkt.js]`** → **`2.100 KB raw / 499 KB gz` JS** + `106 KB raw / 16 KB gz` CSS (giảm từ **`~2.36 MB`** ban đầu).
    - `/ko`: chỉ nạp **`[locale-ko-fRQe6lzh.js]`** → **`2.089 KB raw / 498 KB gz` JS**, `h1="다음 여행은 어디로 떠나실까요?"`.
    - `/es`: chỉ nạp **`[locale-es-svwKJQu2.js]`** → **`2.085 KB raw / 496 KB gz` JS**, `h1="¿A dónde te lleva tu próximo viaje?"`.
    - `/ko/stays`: chỉ nạp `[locale-ko-fRQe6lzh.js]`, `h1="숙소 검색 결과"`; `/es/business`: chỉ nạp `[locale-es-svwKJQu2.js]`, `h1="NTRIP Business Local OS"`.
    - Đổi ngôn ngữ trên header toàn cục `/vi/stays?tab=hourly` → **`/ko/stays?tab=hourly`**, giữ nguyên route & query string.
  - **Ma trận trình duyệt Chromium headless (`scripts/verify-mobile-matrix.mjs` — ALL CHECKS PASSED)**:
    - **12/12** kích thước màn hình (`320px`–`1920px` + ngang `844×390`): `overflow=0px`, `headerOverflow=0px`.
    - **11/11** tuyến ở `360px` trên 4 workspace: `overflow=0px`, `header=0px`.
    - **6/6** lần chuyển ngôn ngữ trên `/vi/unified` (`390px`): `overflow=0px`.
    - **5/5** tuyến lazy-locale isolation (`/vi`, `/ko`, `/es`, `/ko/stays`, `/es/business`) + global switcher preservation: PASS.
    - *Local offline timing*: `DCL=343ms`, `Load=344ms` (không phải Lighthouse; `lighthouse` CLI `NOT_INSTALLED`).
  - **Chunk gốc tách lẻ (`dist/assets`)**: `index-*.js` `568.0KB raw / 124.5KB gz`, `catalog-data` `382.2KB / 114.1KB gz`, `leaflet-vendor` `236.6KB / 53.2KB gz`, `v8-core` `58.5KB / 19.4KB gz`, `locale-vi` `124.9KB / 39.0KB gz`, `locale-ja` `119.9KB / 40.2KB gz`, `locale-ko` `113.9KB / 38.4KB gz`, `locale-es` `109.9KB / 36.8KB gz`, `locale-en` `104.5KB / 35.1KB gz`, `locale-zh` `101.9KB / 38.7KB gz`, lazy `maplibre-gl` `1237.2KB / 289.6KB gz` (+ worker `.mjs` `495.0KB / 141.9KB gz`).
- **Kết quả kiểm tra cục bộ mới nhất (exit code `0`)**: `npm run lint` (`tsc --noEmit`), `compile_applet`, `check-i18n-six.ts --strict-six`, `report-six-locale-coverage.ts`, `check:secrets`, `check:version`, `check:i18n`, `check:hardcoded-i18n` (**91 tệp TSX, 0 vi phạm**), `check:data`, `verify-mobile-matrix.mjs`, và **42/42 test suite** (`ntripV80Unified.test.ts` 12/12, `ntripV80ApiTransactions.test.ts` 4/4).
- **Rào cản trung thực chưa thể đóng trong container**:
  1. Không có thư mục `.git` và không có token GitHub/Vercel/Supabase → chưa thể tạo branch/PR, đồng bộ commit mới nhất `fb39d805...`, chạy CI GitHub, chạy migration `0008`–`0011` trên Supabase live, hay deploy Vercel.
  2. Chưa có kết nối Postgres live trong container → kiểm thử lưu bền vững/đồng thời/RLS chạy trên mô phỏng nguyên tử, chưa nghiệm thu trên DB thật với tài khoản cô lập.
  3. Container chạy Node `v22.24.0` (job `node24_compat` đã cấu hình trên CI, chưa chạy cục bộ).
  4. Container chỉ có Chromium headless shell (`chromium_headless_shell-1247`) → chưa nghiệm thu WebKit, Firefox, thiết bị vật lý thật và chưa có `lighthouse` CLI.
  5. Tổng JS ban đầu (`2.100 KB raw / 499 KB gz`) đã loại bỏ ~550 KB chunk ngôn ngữ thừa; để giảm thêm dưới ngưỡng ~1 MB raw cần tách tiếp `catalog-data` (`382 KB raw`) theo từng tuyến/pagination.

## Khắc phục triệt để 2 lỗi CI `52520256477` (Remote HEAD `42cfdb101114399aa269a7728c8595b6c852adab`)
- **Đối chiếu mã nguồn**: Toàn bộ **639/639 tệp** trong workspace khớp từng byte (Git blob SHA-1) với `main` tại `42cfdb101114399aa269a7728c8595b6c852adab`.
- **Lỗi 1 — `Node.js 24 Compatibility Check` (`npm ci` failed)**:
  - **Nguyên nhân gốc** (đã tái hiện trực tiếp với `npm@11.21.3` — phiên bản đi kèm Node 24): `package-lock.json` cũ thiếu **55 gói optional dependencies đa nền tảng** cho `@tailwindcss/oxide@4.3.5`, `lightningcss@1.33.0`, `@rolldown/binding-*@1.5.1`, `@typescript/typescript-*@7.1.2`. `npm@10.9.9` (Node 22) bỏ qua, nhưng `npm@11` báo `EUSAGE` và dừng ngay ở `npm ci`.
  - **Khắc phục**: Đã đồng bộ lại `package-lock.json` bằng `npm@11 --package-lock-only` (**giữ nguyên toàn bộ version hiện có**, `versionChanges: []`, `removed: 0`, `added: 55`, giữ nguyên `version: 7.3.0`). Đã kiểm chứng cài đặt thật: `npm@11 ci --ignore-scripts` → **`added 209 packages in 21s, EXIT=0`**, đồng thời cả `npm@10 ci --dry-run` lẫn `npm@11 ci --dry-run` đều **PASS**. Đã bổ sung `node24_compat` vào danh sách bắt buộc của **`release_gate`** trong `.github/workflows/ci-e2e.yml`.
- **Lỗi 2 — `Deployment Metadata Check` (`build-meta.json`, environment & commit integrity)**:
  - **Nguyên nhân gốc** (đã xác minh trực tiếp trên live): `https://ntrip.asia`, `https://www.ntrip.asia` và `https://ntrip-virid.vercel.app` đều là alias của **cùng 1 bản Vercel Production** (`etag: "cd516743e1e0693ec788be445ac11e02"`, `version: "7.3.0"`, `commit: "42cfdb1"`, `environment: "PRODUCTION"`). Workflow cũ mặc định `BASE_URL=https://ntrip-virid.vercel.app` nhưng chỉ gán `EXPECTED_ENV=PRODUCTION` khi URL chứa `ntrip.asia`, dẫn đến so lệch `PUBLIC_DEMO != PRODUCTION`.
  - **Khắc phục**:
    - `vite.config.ts`: chuẩn hóa `shortCommit` & `buildEnv` (`.trim().toUpperCase()`, fallback `NTRIP_ENV` trước `PUBLIC_DEMO`) để khớp tuyệt đối `resolveAppMode()`.
    - `.github/workflows/ci-e2e.yml`: mặc định `BASE_URL=https://ntrip.asia`, nhận diện đầy đủ cả 3 alias Production (`ntrip.asia`, `www.ntrip.asia`, `ntrip-virid.vercel.app`) là `PRODUCTION`, từ chối tường minh `expected_env=ANY`, giữ `strict-sha` trên `main`, và bổ sung đối chiếu chéo **`/api/v5/health`**, **`/api/v8/platform-status`** (xác minh khóa thanh toán thật/email thật/indexing/thương mại đều `false`) và thẻ `<meta name="robots" content="noindex, nofollow" />`.
  - **Kết quả mô phỏng trực tiếp trên live (`ntrip.asia` & `ntrip-virid.vercel.app`)**: Cả 2 đều **PASS** (`META OK env=PRODUCTION`, `HEALTH PARITY OK PRODUCTION 7.3.0 allowDemoData=false`, `PLATFORM STATUS OK mode=LIVE_PILOT locales=6 hmac=false replay=supabase_durable`, `NOINDEX LOCK OK`).
- **Hoàn thiện thêm 6 ngôn ngữ ở các thành phần dùng từ điển inline**: Đã bổ sung đầy đủ tiếng Hàn (`ko`) và tiếng Tây Ban Nha Mỹ Latin (`es`) (dùng `uiLocale`) cho `ErrorBoundary.tsx`, `RelatedModulesSection.tsx`, `NaviAIPage.tsx`, và `CatalogItemDetailPage.tsx`; mở rộng `scripts/check-hardcoded-i18n.ts` nhận diện block `es:` chỉ khi tệp định nghĩa đủ 6 ngôn ngữ (`0` vi phạm trên 91 tệp TSX).
- **Cập nhật gói One-Time Setup duy nhất**: `docs/ONE_TIME_SETUP.md` đã tổng hợp đầy đủ Supabase (`owocufgyidzxssqkwyad`, `0008 → 0011`), Vercel Production, HMAC v1.2.0 (`NTRIP_INTEGRATION_HMAC_SECRET` — hiện live báo `integrationHmacConfigured: false`), và PayOS (`PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, webhook `https://ntrip.asia/api/v5/payments/payos/webhook`, giữ `ENABLE_REAL_PAYMENTS=false`).
- **Xác minh cuối sau mọi chỉnh sửa**: `compile_applet`, `lint_applet` (`tsc --noEmit`), `check:secrets`, `check:version`, `check:i18n`, `check:hardcoded-i18n`, `check-i18n-six.ts --strict-six`, `check:data`, **42/42 bộ test** (`ntripV80Unified.test.ts` 12/12, `ntripV80ApiTransactions.test.ts` 4/4) đều **PASS**.
- **Việc còn lại cần chủ sở hữu thao tác ngoài container**: Đẩy bản vá lên **1 nhánh hardening duy nhất** (workspace không có `.git`/GitHub token), cập nhật **1 PR duy nhất** để GitHub Actions xác nhận toàn bộ 9 job xanh, sau đó TIM duyệt đặt `NTRIP_INTEGRATION_HMAC_SECRET` trên Vercel và đối soát migration `0008–0011` trên Supabase live.


