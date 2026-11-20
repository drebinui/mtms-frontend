import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
const contract = JSON.parse(
  readFileSync(resolve('docs/contracts/backend-contract.json'), 'utf8'),
) as {
  commit: string;
  sha256: string;
};
const compatibility = JSON.parse(
  readFileSync(resolve('ops/frontend/compatibility.json'), 'utf8'),
) as {
  backendRevision: string;
};

test('production image serves deep links, immutable chunks and real missing-file/API errors', async ({
  page,
  request,
}) => {
  test.skip(!process.env.MTMS_E2E_CONTAINER_IMAGE, 'Production image acceptance only.');
  const html = await request.get('/profile');
  expect(html.status()).toBe(200);
  expect(html.headers()['content-type']).toContain('text/html');
  expect(html.headers()['cache-control']).toBe('no-cache');
  const source = await html.text();
  const asset = source.match(/src="(\/assets\/[^" ]+\.js)"/)?.[1];
  expect(asset).toBeDefined();
  const js = await request.get(asset!);
  expect(js.status()).toBe(200);
  expect(js.headers()['content-type']).toMatch(/javascript/);
  expect(js.headers()['cache-control']).toContain('immutable');
  for (const path of ['/assets/missing.js', '/missing.js', '/assets/missing.css']) {
    const missing = await request.get(path);
    expect(missing.status()).toBe(404);
    expect(missing.headers()['content-type'] ?? '').not.toContain('text/html');
    expect(missing.headers()['cache-control'] ?? '').not.toContain('immutable');
  }
  const api = await request.get('/api/v1/does-not-exist');
  expect(api.status()).toBe(404);
  expect(api.headers()['content-type']).toContain('application/json');
  expect(api.headers()['cache-control']).toBe('no-store');
  const release = await request.get('/release.json');
  expect(release.status()).toBe(200);
  expect(await release.json()).toMatchObject({
    backendRevision: compatibility.backendRevision,
    contractSourceRevision: contract.commit,
    contractSha256: contract.sha256,
  });
  await page.goto('/shipments');
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  expect(await page.evaluate(() => window.isSecureContext)).toBe(true);
});

test('production proxy preserves socket Origin/Host and rejects cross-origin handshakes', async ({
  request,
  baseURL,
}) => {
  test.skip(!process.env.MTMS_E2E_CONTAINER_IMAGE, 'Production image acceptance only.');
  const same = await request.get('/socket.io/?EIO=4&transport=polling', {
    headers: { Origin: baseURL! },
  });
  expect(same.status()).toBe(200);
  expect((await same.text()).startsWith('0{')).toBe(true);
  const foreign = await request.get('/socket.io/?EIO=4&transport=polling', {
    headers: { Origin: 'https://foreign.invalid' },
  });
  expect(foreign.status()).toBe(403);
  expect(foreign.headers()['content-type']).not.toContain('text/html');
});

test('dedicated DEV company pilot script passes against the isolated production stack', async () => {
  test.skip(
    !process.env.MTMS_E2E_CONTAINER_IMAGE || test.info().project.name !== 'chromium',
    'Pilot CLI is checked once with the Chromium runtime.',
  );
  test.setTimeout(180000);
  const result = await promisify(execFile)(
    process.execPath,
    ['scripts/dev-smoke.mjs', '--create-pilot'],
    {
      env: { ...process.env, MTMS_DEV_SMOKE_LOCAL: '1', PLAYWRIGHT_BROWSERS_PATH: '0' },
      timeout: 170000,
      maxBuffer: 1024 * 1024,
    },
  );
  expect(result.stdout).toContain('DEV company pilot passed');
});
