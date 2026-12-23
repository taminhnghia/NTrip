# NTrip V5.3.1 — CI Failure Matrix (Run #8 Baseline)

- **Baseline Run**: `https://github.com/taminhnghia/NTrip/actions/runs/51301335328` (commit `4e852128d97768333b692525b38d9aa3b9b92a5b`, `completed/failure`)
- **Passing Jobs**: `Install, Lint, i18n, Unit/Integration & Build` (`158476881779`), `Browser Smoke (@smoke)` (`158477263399`)
- **Skipped Jobs**: `Deployment Metadata Check (optional BASE_URL)` (`158476884614`)
- **Failing Jobs**: Desktop 30-journey suite (`18 passed, 12 failed`), Mobile suite (`7 passed, 3 failed`), Aggregate Release Gate.
- **Note on Artifacts**: `playwright-report-desktop`, `playwright-report-mobile`, `playwright-report-smoke`, and `dist-public-demo` require GitHub authentication to download in this environment; all 15 failures were diagnosed directly from source code and reproduction via `npx tsx`.

| # | Suite / Journey | Failure Class | Root Cause | Fix Applied |
|---|---|---|---|---|
| 1 | Desktop `J05` | **P0 App Defect** | `MultiServicePage.tsx` passed `variantId: orig.serviceId` instead of `orig.variantId`, causing `QUOTE_VARIANT_MISMATCH:svc-cafe-table` | Fixed `BuilderItem.variantId` and `buildStructuredItems()`, added `invalidateDraftLock()`, covered by `V531-01`/`V531-02` |
| 2 | Desktop `J11` | **P0 App Defect** | Same `QUOTE_VARIANT_MISMATCH` during order setup + generic cancel button regex | Fixed `variantId` + `data-testid="tl-cancel-suborder-btn"` |
| 3 | Desktop `J25` | **P0 App Defect** | Same `QUOTE_VARIANT_MISMATCH` before idempotent double-click assertion | Fixed `variantId` + asserted persisted `idempotencyKey` |
| 4 | Desktop `J30` | **P0 App Defect** | Same `QUOTE_VARIANT_MISMATCH` + partner row did not display `masterOrderId` | Fixed `variantId`, displayed `masterOrderId` in `partner-suborder-row`, updated footer check to `NTrip v5.3.1` |
| 5 | Mobile `390px multi-service` | **P0 App Defect** | Same `QUOTE_VARIANT_MISMATCH` | Fixed `variantId` + asserted persisted `masterOrderId` on `/vi/timeline` |
| 6 | Desktop `J04` | Test Selector | VI button text is `'Xác nhận đơn (Demo)'`, did not match `/Xác nhận đặt\|Confirm/i` | Added `data-testid="service-checkout-confirm-btn"` |
| 7 | Mobile `390px cafe checkout` | Test Selector | Same VI button text mismatch | Uses `data-testid="service-checkout-confirm-btn"` |
| 8 | Desktop `J03` | Test Locale | Asserted English `'Mist Roasters'` on `/vi/` instead of `'Tiệm Rang Sương Sớm (Demo)'` | Updated assertion to `'Tiệm Rang Sương Sớm'` + persisted `ntrip-marketplace-store-v1` check |
| 9 | Desktop `J06` | Test Locale | Asserted English `'Pine Hearth'` on `/vi/` instead of `'Bếp Thông Đỏ — Lẩu rau & nướng gỗ (Demo)'` | Updated assertion to `'Bếp Thông Đỏ'` |
| 10 | Desktop `J10` | Test Selector | VI button label is `'Thêm'`, did not match `/Thêm dịch vụ\|Add service/i` | Added `data-testid="ms-add-service-btn"` and exact `ms-slot-item` count delta check |
| 11 | Desktop `J15` | Strict Mode Violation | Two buttons matched `'Bảng vận hành Demo'` | Added unique `partner-tab-portal` and `partner-open-portal-after-submit-btn` + reload persistence check |
| 12 | Desktop `J16` | Test Selector | VI label is `'Thêm lịch bảo trì'`, did not match `/Thêm khóa bảo trì\|Add maintenance/i` | Added `partner-maint-*` `data-testid`s + full add/reload/remove/reload persistence check |
| 13 | Desktop `J19` | Wrong Store Key | Read `ntrip-v35-store-v1` instead of `ntrip-v2-store-v1` (`id`, `demoInviteCode`, `members`) | Updated test to read `ntrip-v2-store-v1` + add-member + reload persistence |
| 14 | Desktop `J26` | Timing Race | DOM mutation ran before hydration completed | Wait for `ms-lock-hint` visible first; also force-enable `ms-confirm-order-btn` and verify conflict alert + zero orders |
| 15 | Mobile `390px accommodation` | Ambiguous Selector | `FlexibleStaySearchWidget` quick links did not match exclusion regex | Added `property-card-link` and `property-mobile-book-now-btn` |
