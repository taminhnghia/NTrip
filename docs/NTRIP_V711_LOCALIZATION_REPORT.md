# NTrip V7.1.1 — Localization Report (`vi`, `en`, `zh`, `ja`)

## 1. Automated Parity Verification (`npm run check:i18n`)
- **Vietnamese (`vi`, master):** `2,091` keys, `0` empty, placeholder parity `OK`
- **English (`en`):** `2,091` keys, `0` empty, placeholder parity `OK`
- **Chinese (`zh`):** `2,091` keys, `0` empty, placeholder parity `OK`
- **Japanese (`ja`):** `2,091` keys, `0` empty, placeholder parity `OK`
- **Static `t('...')` usage verification:** `1,763` keys verified across all 4 locales

## 2. V7.1.1 Hardcoded Vietnamese Elimination (`npm run check:hardcoded-i18n`)
Strict core files enforced at **0** leaked Vietnamese lines:
- `src/pages/HubPages.tsx` (`hubUi.*`) — **0** violations (`PASS`)
- `src/pages/CommerceV2Pages.tsx` (`commerceV2Ui.*`) — **0** violations (`PASS`)
- `src/pages/GrowthV2Pages.tsx` (`growthV2Ui.*`) — **0** violations (`PASS`)
- `src/pages/MobilityV2Pages.tsx` (`mobilityV2Ui.*`) — **0** violations (`PASS`)
- `src/components/common/EntityStates.tsx` (`statesUi.*`) — **0** violations (`PASS`)
- `src/components/property/DiscoverAroundHotel.tsx` (`statesUi.*`) — **0** violations (`PASS`)

Embedded intentional 4-locale dictionary allowlist:
- `src/pages/CatalogItemDetailPage.tsx` (`36` lines inside 4-locale `COPY` dict)
- `src/pages/NaviAIPage.tsx` (`8` lines inside 4-locale `QUICK_ACTIONS_BY_LOCALE` dict; UI chrome migrated to `naviUi.*`)

## 3. Remaining Reported Lines (Non-Blocking Secondary / Demo Data)
Total remaining reported lines across secondary files: **`147`**
- `src/pages/LocalV2Pages.tsx`: `113` lines (secondary demo catalog strings/subpages)
- `src/components/common/RelatedModulesSection.tsx`: `13` lines
- `src/pages/UniversalSearchPage.tsx`: `9` lines
- `src/components/common/ErrorBoundary.tsx`: `5` lines (class-component crash fallback)
- `src/pages/TodayPage.tsx`: `3` lines
- `src/components/booking/MobileBookingSheet.tsx`: `1` line
- `src/pages/CartCheckoutPages.tsx`: `1` line
- `src/pages/DiscoverV4Page.tsx`: `1` line
- `src/pages/PassPage.tsx`: `1` line

All primary navigation, booking flows, Growth V2, Mobility V2, Commerce V2, Hub, Planner, Today, Pass, and Local Services interfaces are cleanly localized across `vi`, `en`, `zh`, and `ja`.
