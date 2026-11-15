import { defineConfig, devices } from '@playwright/test';
const port = Number(process.env.PLAYWRIGHT_PORT ?? 4173);
const baseURL = `http://127.0.0.1:${String(port)}`;
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: true,
  // В CI один повтор: на общей машине тяжёлые сценарии иногда упираются в таймаут.
  retries: process.env.CI ? 1 : 0,
  use: {
    baseURL,
    trace: 'retain-on-failure',
    storageState: {
      cookies: [
        {
          name: 'mental_auth_demo',
          value: 'student',
          domain: '127.0.0.1',
          path: '/',
          expires: -1,
          httpOnly: false,
          secure: false,
          sameSite: 'Lax',
        },
      ],
      origins: [],
    },
  },
  projects: [
    {
      name: 'plan-chromium',
      testDir: './tests/e2e-plan',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'plan-mobile',
      testDir: './tests/e2e-plan',
      use: { ...devices['Pixel 7'] },
    },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    {
      name: 'account-chromium',
      testDir: './tests/e2e-account',
      use: {
        ...devices['Desktop Chrome'],
        storageState: { cookies: [], origins: [] },
      },
    },
    {
      name: 'account-mobile',
      testDir: './tests/e2e-account',
      use: {
        ...devices['Pixel 7'],
        storageState: { cookies: [], origins: [] },
      },
    },
  ],
  webServer: {
    command: `${process.env.CI ? '' : 'rtk proxy '}pnpm dev --port ${String(port)} --strictPort`,
    url: baseURL,
    reuseExistingServer: false,
    env: {
      VITE_API_URL: '/backend-api',
      VITE_AUTH_API_URL: '/auth-api',
    },
  },
});
