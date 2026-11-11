import { defineConfig, devices } from '@playwright/test';
const port = Number(process.env.PLAYWRIGHT_PORT ?? 4173);
const baseURL = `http://127.0.0.1:${String(port)}`;
const accountURL = `http://127.0.0.1:${String(port + 1)}`;
const planURL = `http://127.0.0.1:${String(port + 2)}`;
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
      use: { ...devices['Desktop Chrome'], baseURL: planURL },
    },
    {
      name: 'plan-mobile',
      testDir: './tests/e2e-plan',
      use: { ...devices['Pixel 7'], baseURL: planURL },
    },
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
    {
      name: 'account-chromium',
      testDir: './tests/e2e-account',
      use: {
        ...devices['Desktop Chrome'],
        baseURL: accountURL,
        storageState: { cookies: [], origins: [] },
      },
    },
    {
      name: 'account-mobile',
      testDir: './tests/e2e-account',
      use: {
        ...devices['Pixel 7'],
        baseURL: accountURL,
        storageState: { cookies: [], origins: [] },
      },
    },
  ],
  webServer: [
    {
      command: `${process.env.CI ? '' : 'rtk proxy '}pnpm dev --port ${String(port + 2)} --strictPort`,
      url: planURL,
      reuseExistingServer: !process.env.CI,
      env: {
        VITE_ENABLE_MOCKS: 'false',
        VITE_ENABLE_LEARNING_DEMO: 'false',
        VITE_ENABLE_AUTH_MOCKS: 'true',
        VITE_ENABLE_DIAGNOSTIC_MOCKS: 'false',
        VITE_ENABLE_STUDY_PLAN_PREVIEW: 'true',
        VITE_ENABLE_ACCOUNT_PREVIEW: 'true',
        VITE_AUTH_API_URL: '/auth-api',
      },
    },
    {
      // В CI утилиты rtk нет: там pnpm запускается напрямую.
      command: `${process.env.CI ? '' : 'rtk proxy '}pnpm dev --port ${String(port)} --strictPort`,
      url: baseURL,
      reuseExistingServer: !process.env.CI,
      env: {
        VITE_ENABLE_MOCKS: 'true',
        VITE_ENABLE_LEARNING_DEMO: 'true',
        VITE_ENABLE_ACCOUNT_PREVIEW: 'false',
        VITE_ENABLE_AUTH_MOCKS: 'true',
        VITE_ENABLE_DIAGNOSTIC_MOCKS: 'true',
        VITE_AUTH_API_URL: '/auth-api',
        VITE_API_URL: '/api',
      },
    },
    {
      command: `${process.env.CI ? '' : 'rtk proxy '}pnpm dev --port ${String(port + 1)} --strictPort`,
      url: accountURL,
      reuseExistingServer: !process.env.CI,
      env: {
        VITE_ENABLE_MOCKS: 'false',
        VITE_ENABLE_STUDY_PLAN_PREVIEW: 'false',
        VITE_ENABLE_ACCOUNT_PREVIEW: 'false',
        VITE_ENABLE_AUTH_MOCKS: 'false',
        VITE_ENABLE_DIAGNOSTIC_MOCKS: 'false',
        VITE_ENABLE_LEARNING_DEMO: 'false',
        VITE_AUTH_API_URL: '/auth-api',
      },
    },
  ],
});
