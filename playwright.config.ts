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
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    // В CI утилиты rtk нет: там pnpm запускается напрямую.
    command: `${process.env.CI ? '' : 'rtk proxy '}pnpm dev --port ${String(port)} --strictPort`,
    url: baseURL,
    reuseExistingServer: !process.env.CI,
    env: {
      VITE_ENABLE_MOCKS: 'true',
      VITE_ENABLE_AUTH_MOCKS: 'true',
      VITE_ENABLE_DIAGNOSTIC_MOCKS: 'true',
      VITE_AUTH_API_URL: '/auth-api',
      VITE_API_URL: '/api',
    },
  },
});
