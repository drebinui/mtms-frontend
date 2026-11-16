import { defineConfig, devices } from '@playwright/test';

// One engine per invocation keeps the real backend's per-process auth rate limits meaningful.
export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45000,
  expect: { timeout: 10000 },
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    // Auth requests and screenshots can contain credentials/private data: no retained traces.
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
    {
      name: 'webkit',
      use: {
        ...devices['Desktop Safari'],
        ...(process.env.MTMS_WEBKIT_WS_ENDPOINT
          ? {
              connectOptions: {
                wsEndpoint: process.env.MTMS_WEBKIT_WS_ENDPOINT,
                exposeNetwork: '<loopback>',
              },
            }
          : {}),
      },
    },
  ],
  webServer: [
    {
      command: 'node scripts/e2e-backend.mjs',
      gracefulShutdown: { signal: 'SIGTERM', timeout: 15000 },
      url: 'http://127.0.0.1:3010/ready',
      timeout: 120000,
      reuseExistingServer: false,
    },
    {
      command: 'npm run preview -- --host 127.0.0.1',
      url: 'http://127.0.0.1:4173',
      timeout: 30000,
      reuseExistingServer: false,
      env: { MTMS_BACKEND_TARGET: 'http://127.0.0.1:3010' },
    },
  ],
});
