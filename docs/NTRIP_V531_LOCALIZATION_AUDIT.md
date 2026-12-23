# NTrip V5.3.1 — Localization Audit

## Missing UI Keys Recovered Across `vi`, `en`, `zh`, `ja`
The following 6 keys referenced in source components were missing from the locale dictionaries and were added identically across all four languages (`src/locales/vi.ts`, `en.ts`, `zh.ts`, `ja.ts`):

1. `property.fromPrice` (`Từ` / `From` / `起价` / `最安`)
2. `common.all` (`Tất cả` / `All` / `全部` / `すべて`)
3. `mkt.payableNow` (`Thanh toán ngay` / `Payable now` / `立即应付` / `今すぐお支払い`)
4. `mkt.payableLater` (`Thanh toán sau tại điểm đến` / `Payable later at venue` / `到店支付` / `現地でお支払い`)
5. `v50.storefrontSectionsLabel`
6. `v50.commerceModesLabel`

## Automated Source-Usage Guard
- `src/tests/checkI18n.ts` now scans all `t('namespace.key')` string literals across `src/` (excluding `locales/` and `tests/`) and fails if any referenced key is missing from `vi.ts`, alongside existing parity, empty-value, and `{placeholder}` checks across `vi`, `en`, `zh`, and `ja`.
- Verified by `V531-07` in `src/tests/ntripV531.test.ts` and `npm run check:i18n`.
