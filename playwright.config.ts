import { defineConfig, devices } from '@playwright/test';

// The browser tests run on a real build, with their own port and database, next to a running `pnpm dev`.
const port = 3101;

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/api-first.ts',
  forbidOnly: !!process.env.CI,
  workers: 1, // the tests share one database
  reporter: 'list',
  use: { channel: process.env.CI ? 'chrome' : undefined, baseURL: `http://localhost:${port}`, actionTimeout: 10_000, trace: 'retain-on-failure' },
  projects: [
    { name: 'computer', use: devices['Desktop Chrome'] },
    { name: 'phone', use: { ...devices['Desktop Chrome'], viewport: { width: 390, height: 844 }, hasTouch: true }, testMatch: 'start.spec.ts', grep: /home page/ },
  ],
  webServer: {
    // Next.js keeps texts of the site between builds; the emptied database must not meet those of the previous run.
    command: `rm -rf .next/cache/fetch-cache && pnpm db:reset && pnpm build && pnpm start --port ${port}`,
    port,
    timeout: 300_000,
    env: {
      SITE_URL: `http://localhost:${port}`,
      PORTAL_URL: `http://portal.localhost:${port}`,
      DATABASE_URL: 'postgres://fenerbahce:local@127.0.0.1:5434/fenerbahce_test',
      PAYLOAD_SECRET: 'only-for-tests',
      CRON_SECRET: 'only-for-tests',
      CLUB_NEWS_FEED: 'http://localhost:3199/', // only there while club-news.spec.ts runs
      MATCH_FEED: 'http://localhost:3198', // the same for matches.spec.ts
      GOOGLE_MAPS_KEY: 'only-for-tests', // contact.spec.ts answers for Google
      LOCAL_MAIL_FILE: 'test.jsonl',
    },
  },
});
