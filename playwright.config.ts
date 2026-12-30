import { defineConfig, devices } from '@playwright/test';

// The browser tests run on a real build, with their own port and database, next to a running `pnpm dev`.
const port = 3101;

export default defineConfig({
  testDir: 'e2e',
  forbidOnly: !!process.env.CI,
  workers: 1, // two sign-ins of one user at the same moment end each other's session
  reporter: 'list',
  use: { baseURL: `http://localhost:${port}`, actionTimeout: 10_000, trace: 'retain-on-failure' },
  projects: [
    { name: 'computer', use: devices['Desktop Chrome'] },
    { name: 'phone', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true }, testIgnore: 'addresses.spec.ts' },
  ],
  webServer: {
    command: `pnpm db:reset && pnpm build && pnpm start --port ${port}`,
    port,
    timeout: 300_000,
    env: {
      SITE_URL: `http://localhost:${port}`,
      PORTAL_URL: `http://bestuur.localhost:${port}`,
      DATABASE_URL: 'postgres://fenerbahce:local@127.0.0.1:5434/fenerbahce_test',
      PAYLOAD_SECRET: 'only-for-tests',
    },
  },
});
