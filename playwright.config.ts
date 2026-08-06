import { defineConfig, devices } from '@playwright/test'

// Loads `.env` (DATABASE_URL, PAYLOAD_SECRET) for the webServer child and for the
// test helpers, which open the same SQLite database through the Payload local API.
import 'dotenv/config'

/**
 * The suite runs against its own dev server on a dedicated port instead of 3000, so
 * `reuseExistingServer` can never silently attach to whatever half-seeded server a
 * developer happens to have running. The tests assume a seeded database: `pnpm seed`
 * first (destructive, idempotent), then `pnpm test:e2e`.
 */
const PORT = 3110
const BASE_URL = `http://localhost:${PORT}`

export default defineConfig({
  testDir: './tests/e2e',
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* `open: 'never'` keeps failed local runs from blocking on the report server. */
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    /* Tests navigate with paths (`page.goto('/')`) resolved against this. */
    baseURL: BASE_URL,

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], channel: 'chromium' },
    },
  ],
  webServer: {
    command: `pnpm dev --port ${PORT}`,
    /**
     * The test:e2e script runs Playwright under NODE_OPTIONS="--import=tsx/esm", and
     * child processes inherit it. pnpm is itself a Node program, and tsx's loader turns
     * its optional pnpmfile probe into a hard "Cannot find module .pnpmfile.mjs" crash.
     * Playwright merges this over process.env, so the server child gets clean options.
     */
    env: { NODE_OPTIONS: '--no-deprecation' },
    reuseExistingServer: true,
    url: BASE_URL,
  },
})
