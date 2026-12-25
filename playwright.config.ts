import { defineConfig, devices } from '@playwright/test';

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';
const SUITE = process.env.PW_SUITE || 'all';

const REPORT_DIR = `playwright-report/${SUITE}`;
const OUTPUT_DIR = `test-results/${SUITE}`;

export default defineConfig({
  testDir: './e2e',
  outputDir: OUTPUT_DIR,
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: [
    ['list'],
    ['html', { open: 'never', outputFolder: REPORT_DIR }],
    ['json', { outputFile: `${REPORT_DIR}/results.json` }],
  ],
  use: {
    baseURL: BASE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
    actionTimeout: 10000,
    navigationTimeout: 20000,
  },
  projects: [
    {
      name: 'smoke',
      testMatch: /ntrip-v21\.smoke\.spec\.ts/,
      grep: /@smoke/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'desktop',
      // Authoritative V5.3.0 30-journey transaction suite (no legacy overlap)
      testMatch: /ntrip-v53\.transactions\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'mobile',
      // Focused 320px / 390px / 768px mobile responsive & transaction suite
      testMatch: /ntrip-v53\.mobile\.spec\.ts/,
      use: { ...devices['Pixel 7'], viewport: { width: 390, height: 844 } },
    },
    {
      name: 'map',
      testMatch: /ntrip-map-acceptance\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'legacy',
      // Explicitly classified legacy specs (excluded from default CI gate to avoid duplicate execution)
      testMatch: /ntrip-v(25|45|50|51|52)\..*\.spec\.ts/,
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
  ],
});
