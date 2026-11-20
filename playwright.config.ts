import { defineConfig, devices } from '@playwright/test';
import { execFileSync } from 'node:child_process';
import { isIPv4 } from 'node:net';

const container = !!process.env.MTMS_E2E_CONTAINER_IMAGE;
// Docker Desktop forwards host.docker.internal to host loopback. Linux uses the
// private bridge address; never expose the synthetic backend on all interfaces.
const backendHost =
  container && process.platform === 'linux'
    ? execFileSync(
        'docker',
        ['network', 'inspect', 'bridge', '--format', '{{(index .IPAM.Config 0).Gateway}}'],
        { encoding: 'utf8' },
      ).trim()
    : '127.0.0.1';
if (!isIPv4(backendHost)) throw new Error('Invalid Docker bridge gateway.');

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
    baseURL: container ? 'https://localhost:8443' : 'http://127.0.0.1:4173',
    ignoreHTTPSErrors: container,
    // Auth requests and screenshots can contain credentials/private data: no retained traces.
    trace: 'off',
    screenshot: 'off',
    video: 'off',
  },
  projects: [
    ...(process.env.MTMS_E2E_BRANDED_CHROME === '1'
      ? [{ name: 'chrome', use: { ...devices['Desktop Chrome'], channel: 'chrome' } }]
      : []),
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
      url: `http://${backendHost}:3010/ready`,
      env: { MTMS_E2E_BACKEND_HOST: backendHost, MTMS_E2E_SECURE_COOKIE: container ? '1' : '0' },
      timeout: 120000,
      reuseExistingServer: false,
    },
    {
      command: container
        ? 'node scripts/e2e-frontend-container.mjs'
        : 'npm run preview -- --host 127.0.0.1',
      gracefulShutdown: { signal: 'SIGTERM', timeout: 15000 },
      url: container ? 'https://localhost:8443/healthz' : 'http://127.0.0.1:4173',
      ignoreHTTPSErrors: container,
      timeout: container ? 90000 : 30000,
      reuseExistingServer: false,
      env: { MTMS_BACKEND_TARGET: 'http://127.0.0.1:3010' },
    },
  ],
});
