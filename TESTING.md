# TESTING — NTrip v1.1.0

## Automated Commands
- `npm run test:run` — executes all 30 business-logic tests in `src/tests/bookingIntegrity.test.ts` using `tsx` and `node:assert/strict`.
- `npm run check:i18n` — verifies exact nested key parity across `vi`, `en`, `zh`, and `ja` dictionaries.
- `npm run lint` — runs TypeScript/syntax checking.
- `npm run build` — compiles the production bundle.

## Demo Scenarios Quick Guide
- **Scenario B (Sold-out middle night):** Inspect `prop-2` room 1 covering day `+5` from today; availability rejects the stay and suggests nearby available dates.
- **Scenario H (Expired voucher):** Enter `EXPIRED50` at checkout to verify rejection.
- **Scenario I (Non-stackable promo):** Apply `DALAT15` on a Đà Lạt stay to verify best-single-discount-wins without double discounting.
- **Scenario J (Last available room):** Inspect `prop-3` room 1 on days `+2..+6` showing `1` room remaining.
- **Hold Expiry:** Reserve a room, verify the 10-minute countdown timer, let it expire (or test via unit test) to confirm automatic release and recheck button.
- **Invalid Room/Draft Guard:** Open `/checkout` with no draft or `/stays/<slug>?roomId=bad-id` to confirm explicit error messages with zero silent fallback.
