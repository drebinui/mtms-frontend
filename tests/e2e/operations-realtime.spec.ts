import { createHmac, randomUUID } from 'node:crypto';
import { expect, test, type Page, type APIRequestContext } from '@playwright/test';
import { fixturePassword, fixtureLocationIds } from './fixtures';
import type { Shipment, Leg } from '../../src/interfaces/api';
async function login(page: Page, role = 'dispatcher', returnTo?: string) {
  await page.goto('/login' + (returnTo ? '?returnTo=' + encodeURIComponent(returnTo) : ''));
  await page.getByLabel('Email address', { exact: true }).fill(`${role}@frontend-e2e.test`);
  await page.getByLabel('Password', { exact: true }).fill(fixturePassword);
  const logged = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/v1/auth/login' && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  expect((await logged).status()).toBe(200);
  if (returnTo)
    await expect(page.getByRole('button', { name: 'Sign out', exact: true })).toBeVisible();
  else await expect(page.getByText(`${role}@frontend-e2e.test`, { exact: true })).toBeVisible();
}
async function actor(request: APIRequestContext) {
  const result = await request.post('/api/v1/auth/login', {
    data: { email: 'admin@frontend-e2e.test', password: fixturePassword },
  });
  expect(result.status()).toBe(200);
  return {
    Authorization:
      'Bearer ' + ((await result.json()) as { data: { accessToken: string } }).data.accessToken,
  };
}
async function create(request: APIRequestContext, headers: Record<string, string>) {
  const r = await request.post('/api/v1/shipments', {
    headers,
    data: {
      referenceNumber: 'REALTIME-' + randomUUID(),
      originLocationId: fixtureLocationIds.north,
      destinationLocationId: fixtureLocationIds.shared,
    },
  });
  expect(r.status()).toBe(201);
  return ((await r.json()) as { data: { shipment: Shipment } }).data.shipment;
}
async function cleanup(
  request: APIRequestContext,
  headers: Record<string, string>,
  shipment: Shipment,
) {
  // Keep pre-existing draft-count assertions isolated, including when a browser case fails.
  const r = await request.get('/api/v1/shipments/' + shipment.id, { headers });
  if (r.ok()) {
    const value = ((await r.json()) as { data: { shipment: Shipment } }).data.shipment;
    if (!['COMPLETED', 'CANCELLED'].includes(value.status))
      await request.patch('/api/v1/shipments/' + shipment.id, {
        headers,
        data: { status: 'CANCELLED' },
      });
  }
}
async function live(page: Page) {
  await expect(page.getByText('Live updates connected', { exact: true })).toBeVisible({
    timeout: 30000,
  });
}
async function modal(page: Page, name: string) {
  const dialog = page.getByRole('dialog', { name, exact: true });
  await expect(dialog).toBeVisible();
  await expect(dialog).not.toHaveClass(/ant-zoom-(appear|enter)/);
  return dialog;
}
async function drawer(page: Page, name: string) {
  const dialog = page.getByRole('dialog', { name, exact: true });
  await expect(dialog).toBeVisible();
  await expect(
    dialog.locator('xpath=ancestor::*[contains(@class,"ant-drawer-content-wrapper")]'),
  ).not.toHaveClass(/ant-drawer-panel-motion-\w+-(appear|enter)/);
  await expect(dialog.locator('.ant-spin-spinning')).toHaveCount(0);
  return dialog;
}

test('two independent sessions converge through all four events and keep an unsaved editor draft', async ({
  page,
  browser,
  request,
  baseURL,
  ignoreHTTPSErrors,
}) => {
  test.setTimeout(180000);
  const headers = await actor(request);
  const shipment = await create(request, headers);
  const second = await browser.newContext({ baseURL, ignoreHTTPSErrors });
  const operator = await second.newPage();
  try {
    await login(page);
    await login(operator, 'admin');
    await page.goto('/shipments/' + shipment.id);
    await operator.goto('/shipments/' + shipment.id);
    await live(page);
    await live(operator);
    await page.getByRole('button', { name: 'Edit metadata', exact: true }).click();
    const editor = await modal(page, 'Edit metadata');
    await editor.getByLabel('Description', { exact: true }).fill('My preserved draft');
    const meta = await request.patch('/api/v1/shipments/' + shipment.id, {
      headers,
      data: { description: 'Remote confirmed metadata' },
    });
    expect(meta.status()).toBe(200);
    await expect(page.getByText('Remote confirmed metadata', { exact: true })).toBeVisible();
    await expect(operator.getByText('Remote confirmed metadata', { exact: true })).toBeVisible();
    await expect(editor.getByLabel('Description', { exact: true })).toHaveValue(
      'My preserved draft',
    );
    await expect(editor.getByText(/Newer shipment data is available/)).toBeVisible();
    await editor.getByRole('button', { name: 'Cancel', exact: true }).click();
    const created = await request.post(`/api/v1/shipments/${shipment.id}/legs`, {
      headers,
      data: {
        sequence: 1,
        transportMode: 'ROAD',
        originLocationId: shipment.originLocationId,
        destinationLocationId: shipment.destinationLocationId,
      },
    });
    expect(created.status()).toBe(201);
    const leg = ((await created.json()) as { data: { leg: Leg } }).data.leg;
    await expect(page.getByRole('button', { name: 'Leg 1', exact: true })).toBeVisible();
    await live(page);
    let details = 0;
    page.on('request', (r) => {
      if (new URL(r.url()).pathname === '/api/v1/shipments/' + shipment.id && r.method() === 'GET')
        details++;
    });
    expect(
      (
        await request.patch('/api/v1/shipments/' + shipment.id, {
          headers,
          data: { status: 'PLANNED' },
        })
      ).status(),
    ).toBe(200);
    await expect(
      page.locator('.catalog-heading').getByText('Planned', { exact: true }),
    ).toBeVisible();
    await live(page);
    expect(details).toBe(1);
    await page.getByRole('button', { name: 'Leg 1', exact: true }).click();
    const legView = await drawer(page, 'Leg 1');
    let legReads = 0;
    page.on('request', (r) => {
      if (new URL(r.url()).pathname === '/api/v1/legs/' + leg.id && r.method() === 'GET')
        legReads++;
    });
    expect(
      (
        await request.post(`/api/v1/legs/${leg.id}/events`, {
          headers,
          data: { eventType: 'LEG_STATUS_CHANGED', metadata: { status: 'READY' } },
        })
      ).status(),
    ).toBe(201);
    await expect(legView.getByText('Ready', { exact: true })).toBeVisible();
    await live(page);
    expect(legReads).toBe(1);
    const carriers = (await (
      await request.get('/api/v1/carriers?transportMode=ROAD', { headers })
    ).json()) as { data: { carriers: Array<{ id: string; name: string }> } };
    const carrier = carriers.data.carriers[0]!;
    expect(
      (
        await request.post(`/api/v1/legs/${leg.id}/events`, {
          headers,
          data: {
            eventType: 'CARRIER_ASSIGNED',
            metadata: { carrierId: carrier.id },
            description: 'Carrier from another session',
          },
        })
      ).status(),
    ).toBe(201);
    await expect(legView.getByText(carrier.name, { exact: true })).toBeVisible();
    await live(page);
    await legView.getByRole('button', { name: 'Show leg history', exact: true }).click();
    await expect(
      page.locator('.history-panel').getByText('Carrier from another session', { exact: true }),
    ).toBeVisible();
    await page.getByRole('link', { name: 'Back to shipments', exact: true }).click();
    await expect(page.getByText(/This list is not live/)).toBeVisible();
    await expect(page.getByText('Live updates connected', { exact: true })).toHaveCount(0);
  } finally {
    await second.close();
    await cleanup(request, headers, shipment);
  }
});

test('REST works while sockets are blocked and a polling reconnect recovers missed children and history', async ({
  page,
  context,
  request,
}) => {
  test.setTimeout(150000);
  const headers = await actor(request);
  const shipment = await create(request, headers);
  const block = async (route: import('@playwright/test').Route) => {
    await route.abort();
  };
  await context.route('**/socket.io/**', block);
  try {
    await login(page);
    await page.goto('/shipments/' + shipment.id);
    await expect(page.getByText('Live updates unavailable', { exact: true })).toBeVisible({
      timeout: 30000,
    });
    expect(
      (
        await request.patch('/api/v1/shipments/' + shipment.id, {
          headers,
          data: { description: 'REST fallback' },
        })
      ).status(),
    ).toBe(200);
    await page
      .locator('.catalog-heading')
      .getByRole('button', { name: 'Refresh', exact: true })
      .click();
    await expect(page.getByText('REST fallback', { exact: true })).toBeVisible();
    expect(
      (
        await request.post(`/api/v1/shipments/${shipment.id}/legs`, {
          headers,
          data: {
            sequence: 1,
            transportMode: 'ROAD',
            originLocationId: shipment.originLocationId,
            destinationLocationId: shipment.destinationLocationId,
          },
        })
      ).status(),
    ).toBe(201);
    await page.routeWebSocket('**/socket.io/**', (socket) => socket.close());
    let polls = 0;
    page.on('response', (r) => {
      const u = new URL(r.url());
      if (
        u.pathname.startsWith('/socket.io') &&
        u.searchParams.get('transport') === 'polling' &&
        r.status() === 200
      )
        polls++;
    });
    await page.getByRole('button', { name: 'Reconnect updates', exact: true }).click();
    await context.unroute('**/socket.io/**', block);
    await live(page);
    await expect(page.getByRole('button', { name: 'Leg 1', exact: true })).toBeVisible();
    await expect(
      page.locator('.history-panel').getByText('Leg created', { exact: true }),
    ).toBeVisible();
    expect(polls).toBeGreaterThan(0);
  } finally {
    await cleanup(request, headers, shipment);
  }
});

test('JWT expiry reconnects with coordinated refresh and does not put credentials in socket URLs', async ({
  page,
  request,
  browserName,
}) => {
  test.skip(
    browserName !== 'chromium',
    'Expiry timing is verified once against the real backend; transport/UI cases run in every engine.',
  );
  test.setTimeout(120000);
  const headers = await actor(request);
  const shipment = await create(request, headers);
  let refreshes = 0;
  let me = 0;
  let expired = false;
  const connections = new Set<string>();
  const received = (text: string) => {
    for (const packet of text.split('\x1e')) {
      if (packet === '41') expired = true;
      if (packet.startsWith('40{')) {
        const value = JSON.parse(packet.slice(2)) as { sid?: string };
        if (value.sid) connections.add(value.sid);
      }
    }
  };
  const urls: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.pathname === '/api/v1/auth/refresh') refreshes++;
    if (u.pathname === '/api/v1/users/me') me++;
    if (u.pathname.startsWith('/socket.io')) urls.push(r.url());
  });
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (
      url.pathname.startsWith('/socket.io') &&
      url.searchParams.get('transport') === 'polling' &&
      response.request().method() === 'GET' &&
      response.status() === 200
    )
      void response
        .text()
        .then(received)
        .catch(() => {});
  });
  page.on('websocket', (socket) => {
    urls.push(socket.url());
    socket.on('framereceived', (frame) => received(String(frame.payload)));
  });
  await page.route('**/api/v1/auth/login', async (route) => {
    const response = await route.fetch();
    const body = (await response.json()) as { data: { accessToken: string } };
    const parts = body.data.accessToken.split('.');
    const claims = JSON.parse(Buffer.from(parts[1]!, 'base64url').toString()) as Record<
      string,
      unknown
    >;
    // Synthetic-only clock-skew fixture: retain expiresIn but let the server JWT expire early.
    claims.exp = Math.floor(Date.now() / 1000) + 20;
    const payload = Buffer.from(JSON.stringify(claims)).toString('base64url');
    const signed = parts[0] + '.' + payload;
    body.data.accessToken =
      signed +
      '.' +
      createHmac('sha256', 'frontend-e2e-access-secret-is-synthetic-only')
        .update(signed)
        .digest('base64url');
    await route.fulfill({ response, json: body });
  });
  try {
    await login(page, 'dispatcher', '/shipments/' + shipment.id);
    await live(page);
    const beforeMe = me;
    const beforeRefresh = refreshes;
    await expect.poll(() => refreshes, { timeout: 45000 }).toBe(beforeRefresh + 1);
    await expect.poll(() => connections.size, { timeout: 30000 }).toBeGreaterThanOrEqual(2);
    await live(page);
    expect(expired).toBe(true);
    expect(me).toBe(beforeMe);
    expect(
      urls.every((value) => {
        const u = new URL(value);
        return !['accessToken', 'token', 'authorization'].some((key) => u.searchParams.has(key));
      }),
    ).toBe(true);
    expect(
      (
        await request.patch('/api/v1/shipments/' + shipment.id, {
          headers,
          data: { description: 'After token expiry' },
        })
      ).status(),
    ).toBe(200);
    await expect(page.getByText('After token expiry', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  } finally {
    await cleanup(request, headers, shipment);
  }
});

test('keeps foreign shipment subscriptions unavailable and own customer shipments read-only', async ({
  page,
}) => {
  test.setTimeout(90000);
  await login(page, 'customer');
  for (const id of [
    '77777777-7777-4777-8777-000000000001',
    '77777777-7777-4777-8777-999999999999',
  ]) {
    await page.goto('/shipments/' + id);
    await expect(
      page.getByText('This shipment does not exist or is not available to your account.', {
        exact: true,
      }),
    ).toBeVisible({ timeout: 30000 });
    await expect(page.getByText('Live updates connected', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'NORTH-REF-001', exact: true })).toHaveCount(0);
  }
  await page.goto('/shipments/77777777-7777-4777-8777-000000000002');
  await live(page);
  await expect(page.getByRole('heading', { name: 'SOUTH-REF-001', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add leg', exact: true })).toHaveCount(0);
});
