# NTrip V4.5.0 Known Issues & Limitations

- **PUBLIC_DEMO Mode**: All transactional persistence, locks, payments, refunds, notifications, and analytics run locally in the browser. Cross-device concurrency and real payment settlement require backend integration (`ENABLE_REAL_*` flags remain `false`).
- **Local Chromium E2E**: Blocked in containers without pre-installed Chromium binaries (`npx playwright install chromium` required locally or via CI).
- **External Maps**: Discover 3.0 Distance View displays internal estimated distance ordering without calling paid external mapping APIs.
- **Same-Venue Grouping**: Items from the same provider & venue share one sub-order for backward compatibility, while each line item preserves its own `cancellationPolicy` snapshot.
