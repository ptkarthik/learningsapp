import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests run the production builds of the API and web app.
 * The API uses an in-memory PGlite database, so every run starts empty.
 * Locally we drive the installed Google Chrome (channel: 'chrome'); CI installs Playwright's Chromium.
 */
const useBundled = !!process.env.CI;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: { baseURL: 'http://localhost:3000', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], ...(useBundled ? {} : { channel: 'chrome' }) } },
    {
      name: 'mobile',
      testMatch: /responsive\.spec\.ts/,
      use: { ...devices['Pixel 7'], ...(useBundled ? {} : { channel: 'chrome' }) },
    },
  ],
  webServer: [
    {
      command: 'node --enable-source-maps apps/api/dist/main.js',
      url: 'http://localhost:4000/api/v1/health',
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        NODE_ENV: 'development',
        PORT: '4000',
        DATABASE_URL: 'pglite:memory',
        APP_URL: 'http://localhost:3000',
        AUTH_SECRET: 'e2e-secret-e2e-secret-e2e-secret-0001',
        EMAIL_TRANSPORT: 'dev-outbox',
        BOOTSTRAP_SUPER_ADMIN_EMAILS: 'admin@e2e.test,editor@e2e.test',
        RATE_LIMIT_PER_MINUTE: '1000',
        // all E2E traffic shares one IP; brute-force limits are covered by API integration tests
        AUTH_RATE_LIMIT: 'false',
        LOG_LEVEL: 'warn',
      },
    },
    {
      command: 'pnpm --filter @devskill/web start',
      url: 'http://localhost:3000',
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
