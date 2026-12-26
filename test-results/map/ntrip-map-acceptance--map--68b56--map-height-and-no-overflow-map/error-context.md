# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: ntrip-map-acceptance.spec.ts >> @map-deterministic NTrip V7.0.3 Deterministic Map Acceptance >> D8. Multi-viewport resize check (320px, 390px, 768px, 1440px) keeps non-zero map height and no overflow
- Location: e2e/ntrip-map-acceptance.spec.ts:346:3

# Error details

```
Error: browserType.launch: Executable doesn't exist at /ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell
╔════════════════════════════════════════════════════════════╗
║ Looks like Playwright was just installed or updated.       ║
║ Please run the following command to download new browsers: ║
║                                                            ║
║     npx playwright install                                 ║
║                                                            ║
║ <3 Playwright Team                                         ║
╚════════════════════════════════════════════════════════════╝
```