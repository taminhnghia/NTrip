# NTrip V5.3.2 — Transaction Regression Summary

## Executed Automated Suites (`npm run test:run`)
All **18/18 suites** and **383/383 tests** exited `0` locally.

### Unit Suites (`npm run test:unit` — 5 suites, 119/119 PASS)
- `bookingIntegrity.test.ts`: 52/52 PASS
- `reelsV13.test.ts`: 25/25 PASS
- `marketplace.test.ts`: 13/13 PASS
- `flexibleStay.test.ts`: 12/12 PASS
- `phase04c.test.ts`: 17/17 PASS

### Integration & Release Suites (`npm run test:integration` — 13 suites, 264/264 PASS)
- `ntripV2.test.ts`: 22/22 PASS
- `ntripV21.test.ts`: 12/12 PASS
- `ntripV25.test.ts`: 9/9 PASS
- `ntripV30.test.ts`: 12/12 PASS
- `ntripV35.test.ts`: 12/12 PASS
- `ntripV40.test.ts`: 30/30 PASS
- `ntripV45.test.ts`: 50/50 PASS
- `ntripV50.test.ts`: 40/40 PASS
- `ntripV51.test.ts`: 15/15 PASS
- `ntripV52.test.ts`: 12/12 PASS
- `ntripV53.test.ts`: 32/32 PASS
- `ntripV531.test.ts`: 8/8 PASS
- `ntripV532.test.ts`: 10/10 PASS

## V5.3.2 New Regression Coverage (`src/tests/ntripV532.test.ts`)
- `V532-01`: Hourly stay mode yields real available catalog properties for default window.
- `V532-02`: `FlexibleStayPages` exposes `property-card-link`, hourly URL context, and `resetFilters` control.
- `V532-03`: Default combo + added catalog service reconciles exact flattened item count and total.
- `V532-04`: Layer 3 blocks invalid/tampered direct calls with zero state mutations (`J26` contract).
- `V532-05`: `releaseHoldById` releases abandoned hold idempotently and clears non-confirmed blocks.
- `V532-06`: `releaseHoldById` blocks cross-session release and blocks releasing `CONVERTED` holds.
- `V532-07`: `replaceHoldForQuote` rejects cross-session swap and keeps old hold intact on failure.
- `V532-08`: `MultiServicePage` releases abandoned holds on invalidation and unmount.
- `V532-09`: `stay.resetFilters` key exists and is non-empty across `vi`/`en`/`zh`/`ja`.
- `V532-10`: CI workflow Stage A, Vercel verification, version `5.3.2`, SW `ntrip-static-v532`, `PUBLIC_DEMO` parity.
