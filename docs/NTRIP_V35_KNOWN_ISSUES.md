# NTrip V3.5.0 — Known Issues & Environment Gaps

1. **Playwright Chromium E2E (`BLOCKED` locally)**:
   - Browser binaries are not installed in this container (`~/.cache/ms-playwright`).
   - Full browser specs live in `e2e/ntrip-v25.journeys.spec.ts` and are wired into `.github/workflows/ci-e2e.yml`.
2. **Legacy asset audit (`public/assets/aistudio/`)**:
   - `public/assets/aistudio/image_181f7ecb.png` is no longer referenced in `src/` (replaced by `/images/dalat-mist.jpg` and mapped via `resolveMediaSrc()`). Left intact to avoid destructive deletion of uploaded workspace assets.
   - Prompt attachment text files in `public/assets/aistudio/` are kept intact as session records.
3. **Browser-local persistence caveat (`PUBLIC_DEMO`)**:
   - Resource blocks, ledger entries, partner records, and structured orders persist via `safeStorage` inside the user's browser only. Cross-device atomic locking requires a future server backend.
4. **Independent NTrip architecture**:
   - All V3.5 features run standalone without NTrip Pro connectivity.
