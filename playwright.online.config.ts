import { defineConfig, devices } from '@playwright/test';

// A short look at the released site itself. It only reads.
export default defineConfig({
  testDir: 'e2e-online',
  forbidOnly: !!process.env.CI,
  retries: 2, // a sleeping database needs a moment
  reporter: 'list',
  use: { ...devices['Desktop Chrome'], channel: process.env.CI ? 'chrome' : undefined, baseURL: process.env.ONLINE_URL },
});
