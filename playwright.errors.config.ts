import { defineConfig, devices } from '@playwright/test';
const port = 4275;
export default defineConfig({
  testDir: './tests/e2e-errors',
  use: { baseURL: `http://127.0.0.1:${String(port)}` },
  projects: [
    { name: 'errors-desktop', use: { ...devices['Desktop Chrome'] } },
    { name: 'errors-mobile', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `${process.env.CI ? '' : 'rtk proxy '}pnpm exec vite preview --host 127.0.0.1 --port ${String(port)} --strictPort`,
    url: `http://127.0.0.1:${String(port)}`,
    reuseExistingServer: false,
  },
});
