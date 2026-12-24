// Playwright config of the smoke tests (`pnpm test:smoke`, tests/smoke): before every update, a buyer's way through
// the shop (home → catalogue → search → product → cart → checkout with cash on delivery) and the manager's (admin:
// the order opens and is confirmed), plus 404 / sitemap / robots / blog. They never use the dev server or its DB:
// webServer starts tests/smoke/server.mjs — its own production build on :3100 (built into .next/smoke) over a copy
// of payload-shop.db with every outside service switched off (OUTBOUND_OFF=1). System Chrome (channel 'chrome'), no browser downloads.
// Projects: desktop 1440 and phone 390 for the buyer's way; admin (desktop 1680) after both.
import { defineConfig, devices } from '@playwright/test'

import { SMOKE_URL } from './tests/smoke/env'

const chrome = { ...devices['Desktop Chrome'], channel: 'chrome' as const }

export default defineConfig({
  testDir: './tests/smoke',
  forbidOnly: !!process.env.CI,
  // One small server and one SQLite copy: tests run one at a time, in file order
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  outputDir: 'data/smoke/results',
  globalSetup: './tests/smoke/warmup.ts',
  globalTeardown: './tests/smoke/teardown.ts',
  use: {
    baseURL: SMOKE_URL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    locale: 'uk-UA',
    timezoneId: 'Europe/Kyiv',
    navigationTimeout: 90_000,
    actionTimeout: 20_000,
  },
  projects: [
    {
      name: 'desktop',
      testIgnore: /admin\.spec/,
      use: { ...chrome, viewport: { width: 1440, height: 900 } },
    },
    {
      name: 'phone',
      testMatch:
        /(a11y|home|product|checkout|landing|bundle|subscription|addresses|compare|chat|early-press|speed)\.spec/,
      use: {
        ...chrome,
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 2,
        isMobile: true,
        hasTouch: true,
      },
    },
    {
      name: 'admin',
      testMatch: /admin\.spec/,
      dependencies: ['desktop'],
      // Payload folds its menu at ≤1440 px
      use: { ...chrome, viewport: { width: 1680, height: 1000 } },
    },
  ],
  webServer: {
    command: 'node tests/smoke/server.mjs',
    url: `${SMOKE_URL}/robots.txt`,
    reuseExistingServer: false,
    timeout: 900_000,
    stdout: 'pipe',
    stderr: 'pipe',
  },
})
