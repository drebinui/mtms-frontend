import { expect, test, type Page, type Locator } from '@playwright/test';
import type { Leg, Location, Shipment } from '../../src/interfaces/api';
import { fixturePassword, fixtureShipmentIds } from './fixtures';
test.use({ timezoneId: 'Europe/Berlin', actionTimeout: 15000 });
async function login(page: Page, role = 'dispatcher') {
  await page.goto('/login');
  await page.getByLabel('Email address', { exact: true }).fill(`${role}@frontend-e2e.test`);
  await page.getByLabel('Password', { exact: true }).fill(fixturePassword);
  const response = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/auth/login' &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const result = await response;
  expect(result.status()).toBe(200);
  await expect(page.getByText(`${role}@frontend-e2e.test`, { exact: true })).toBeVisible();
  return {
    Authorization: `Bearer ${((await result.json()) as { data: { accessToken: string } }).data.accessToken}`,
  };
}
async function settledDialog(page: Page, name: string) {
  const dialog = page.getByRole('dialog', { name, exact: true });
  await expect(dialog).toBeVisible();
  const drawer = dialog.locator('xpath=ancestor::*[contains(@class,"ant-drawer-content-wrapper")]');
  if (await drawer.count())
    await expect(drawer).not.toHaveClass(/ant-drawer-panel-motion-\w+-(appear|enter)/);
  else await expect(dialog).not.toHaveClass(/ant-zoom-(appear|enter)/);
  return dialog;
}
async function choose(page: Page, root: Locator, name: string, label: string) {
  await root
    .locator('.ant-select')
    .filter({ has: root.page().getByRole('combobox', { name, exact: true }) })
    .locator('.ant-select-selector')
    .click();
  await page.locator('.ant-select-dropdown:visible').getByText(label, { exact: true }).click();
}
async function reference(root: Locator, name: string, id?: string, laterPage?: number) {
  const control = root
    .locator('.reference-select')
    .filter({ has: root.page().getByRole('combobox', { name, exact: true }) });
  await control.locator('.ant-select-selector').click();
  const popup = control.locator('.ant-select-dropdown');
  await expect(popup).toBeVisible();
  await expect(popup).not.toHaveClass(/ant-slide-up-(appear|enter)/);
  if (laterPage) {
    await control.locator('.reference-pagination input').fill(String(laterPage));
    await control.locator('.reference-pagination input').press('Enter');
    await expect(control.locator('.reference-pagination input')).toHaveValue(String(laterPage));
  }
  await expect(control.locator('.ant-select-loading')).toHaveCount(0);
  const options = control.locator('.ant-select-item-option');
  const option = id ? control.locator(`.ant-select-item-option[title$="${id}"]`) : options.first();
  const title = await option.getAttribute('title');
  expect(title).toBeTruthy();
  await expect(option).toBeInViewport();
  await option.click();
  return title!.slice(-36);
}
async function confirm(page: Page, label: string, path: string, data: unknown, cancel = false) {
  await page.getByRole('button', { name: label, exact: true }).click();
  const modal = await settledDialog(page, label);
  const changed = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === path &&
      ['POST', 'PATCH'].includes(response.request().method()),
  );
  await modal
    .getByRole('button', { name: cancel ? 'Confirm cancellation' : 'Confirm action', exact: true })
    .click();
  const response = await changed;
  expect(response.status()).toBe(response.request().method() === 'POST' ? 201 : 200);
  expect(response.request().postDataJSON()).toEqual(data);
  await expect(modal).toHaveCount(0);
}
test('creates ROAD–AIR–ROAD, uses UTC through DST, assigns a carrier and explicitly completes the lifecycle', async ({
  page,
  context,
  browserName,
}) => {
  test.setTimeout(browserName === 'webkit' ? 300000 : 180000);
  const headers = await login(page);
  const locations = (
    (await (await context.request.get('/api/v1/locations?pageSize=20', { headers })).json()) as {
      data: { locations: Location[] };
    }
  ).data.locations.slice(0, 4);
  const created = await context.request.post('/api/v1/shipments', {
    headers,
    data: {
      referenceNumber: 'LIFECYCLE-ROAD-AIR-ROAD',
      originLocationId: locations[0]!.id,
      destinationLocationId: locations[3]!.id,
    },
  });
  expect(created.status()).toBe(201);
  const shipment = ((await created.json()) as { data: { shipment: Shipment } }).data.shipment;
  await page.goto(`/shipments/${shipment.id}`);
  await expect(page.getByRole('button', { name: 'Plan shipment', exact: true })).toBeDisabled();
  const legs: Leg[] = [];
  for (let index = 0; index < 3; index++) {
    await page.getByRole('button', { name: 'Add leg', exact: true }).click();
    const modal = await settledDialog(page, 'Add leg');
    await expect(modal.getByLabel('Sequence number')).toHaveValue(String(index + 1));
    await choose(page, modal, 'Transport mode', index === 1 ? 'Air' : 'Road');
    await reference(modal, 'Origin location', locations[index]!.id);
    await reference(modal, 'Destination location', locations[index + 1]!.id);
    if (index === 0) {
      await modal.getByLabel('Planned departure', { exact: true }).fill('2026-03-29 02:30:00');
      await modal.getByLabel('Planned departure', { exact: true }).press('Enter');
      await modal.getByLabel('Planned arrival', { exact: true }).fill('2026-03-29 03:30:00');
      await modal.getByLabel('Planned arrival', { exact: true }).press('Enter');
    }
    const saving = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/v1/shipments/${shipment.id}/legs` &&
        response.request().method() === 'POST',
    );
    await modal.getByRole('button', { name: 'Save leg', exact: true }).click();
    const saved = await saving;
    expect(saved.status()).toBe(201);
    if (index === 0)
      expect(saved.request().postDataJSON()).toMatchObject({
        plannedDepartureAt: '2026-03-29T02:30:00.000Z',
        plannedArrivalAt: '2026-03-29T03:30:00.000Z',
      });
    const leg = ((await saved.json()) as { data: { leg: Leg } }).data.leg;
    legs.push(leg);
    const drawer = await settledDialog(page, `Leg ${index + 1}`);
    await expect(drawer).toBeVisible();
    await drawer.getByRole('button', { name: 'Close', exact: true }).click();
    if (index < 2)
      await expect(page.getByRole('button', { name: 'Plan shipment', exact: true })).toBeDisabled();
  }
  await page.getByRole('button', { name: 'Leg 1', exact: true }).click();
  await settledDialog(page, 'Leg 1');
  await page.getByRole('button', { name: 'Assign or clear carrier', exact: true }).click();
  const assignment = await settledDialog(page, 'Assign or clear carrier');
  const carrierId = await reference(assignment, 'Select a carrier', undefined, 6);
  await assignment.getByLabel('Comment (optional)').fill('Carrier confirmed');
  const assigning = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `/api/v1/legs/${legs[0]!.id}/events` &&
      response.request().method() === 'POST',
  );
  await assignment.getByRole('button', { name: 'Confirm action', exact: true }).click();
  expect((await assigning).request().postDataJSON()).toEqual({
    eventType: 'CARRIER_ASSIGNED',
    metadata: { carrierId },
    description: 'Carrier confirmed',
  });
  await expect(assignment).toHaveCount(0);
  await page
    .getByRole('dialog', { name: 'Leg 1', exact: true })
    .getByRole('button', { name: 'Close', exact: true })
    .click();
  await expect(page.getByRole('button', { name: 'Plan shipment', exact: true })).toBeEnabled();
  await confirm(page, 'Plan shipment', `/api/v1/shipments/${shipment.id}`, { status: 'PLANNED' });
  await confirm(page, 'Start shipment', `/api/v1/shipments/${shipment.id}`, {
    status: 'IN_PROGRESS',
  });
  await expect(page.getByRole('button', { name: 'Complete shipment', exact: true })).toBeDisabled();
  for (const leg of legs) {
    await page.getByRole('button', { name: `Leg ${leg.sequence}`, exact: true }).click();
    await settledDialog(page, `Leg ${leg.sequence}`);
    if (leg.sequence === 1) {
      await page.getByRole('button', { name: 'Edit leg', exact: true }).click();
      const editor = await settledDialog(page, 'Edit leg');
      await editor.getByLabel('Actual departure', { exact: true }).fill('2026-10-25 02:30:00');
      await editor.getByLabel('Actual departure', { exact: true }).press('Enter');
      await editor.getByLabel('Actual arrival', { exact: true }).fill('2026-10-25 03:30:00');
      await editor.getByLabel('Actual arrival', { exact: true }).press('Enter');
      const patched = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === `/api/v1/legs/${leg.id}` &&
          response.request().method() === 'PATCH',
      );
      await editor.getByRole('button', { name: 'Save changes', exact: true }).click();
      const patch = await patched;
      expect(patch.status()).toBe(200);
      expect(patch.request().postDataJSON()).toEqual({
        actualDepartureAt: '2026-10-25T02:30:00.000Z',
        actualArrivalAt: '2026-10-25T03:30:00.000Z',
      });
      await expect(editor).toHaveCount(0);
    }
    for (const [label, status] of [
      ['Mark leg ready', 'READY'],
      ['Start leg', 'IN_PROGRESS'],
      ['Complete leg', 'COMPLETED'],
    ]) {
      await confirm(page, label!, `/api/v1/legs/${leg.id}/events`, {
        eventType: 'LEG_STATUS_CHANGED',
        metadata: { status },
      });
    }
    if (leg.sequence === 1) {
      await page.getByRole('button', { name: 'Assign or clear carrier', exact: true }).click();
      const clear = await settledDialog(page, 'Assign or clear carrier');
      await clear.locator('.ant-select-clear').click();
      const cleared = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === `/api/v1/legs/${leg.id}/events` &&
          response.request().method() === 'POST',
      );
      await clear.getByRole('button', { name: 'Confirm action', exact: true }).click();
      const result = await cleared;
      expect(result.status()).toBe(201);
      expect(result.request().postDataJSON()).toEqual({
        eventType: 'CARRIER_ASSIGNED',
        metadata: { carrierId: null },
      });
      await expect(clear).toHaveCount(0);
    }
    await page
      .getByRole('dialog', { name: `Leg ${leg.sequence}`, exact: true })
      .getByRole('button', { name: 'Close', exact: true })
      .click();
  }
  await expect(
    page.locator('.catalog-heading').getByText('In progress', { exact: true }),
  ).toBeVisible();
  await confirm(page, 'Complete shipment', `/api/v1/shipments/${shipment.id}`, {
    status: 'COMPLETED',
  });
  await page.reload();
  await expect(
    page.locator('.catalog-heading').getByText('Completed', { exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add leg', exact: true })).toHaveCount(0);
  await expect(
    page.locator('.history-panel').getByText('Carrier confirmed', { exact: true }),
  ).toBeVisible();
  await page.getByRole('button', { name: 'Leg 1', exact: true }).click();
  await settledDialog(page, 'Leg 1');
  await expect(page.getByRole('button', { name: 'Edit leg', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Show leg history', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`events.shipmentLegId=${legs[0]!.id}`));
  await expect(
    page.locator('.history-panel').getByText('Records: 6', { exact: true }),
  ).toBeVisible();
  await page.screenshot({ path: test.info().outputPath('route-lifecycle.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('validates server route rules, partial progress, cancelled sequence reservations and paginated history', async ({
  page,
  context,
}) => {
  test.setTimeout(120000);
  const headers = await login(page, 'admin');
  const a = '55555555-5555-4555-8555-000000000002';
  const b = '55555555-5555-4555-8555-000000000001';
  const created = await context.request.post('/api/v1/shipments', {
    headers,
    data: { referenceNumber: 'LONG-ROUTE', originLocationId: a, destinationLocationId: b },
  });
  const shipment = ((await created.json()) as { data: { shipment: Shipment } }).data.shipment;
  const ids: string[] = [];
  for (let sequence = 1; sequence <= 21; sequence++) {
    const result = await context.request.post(`/api/v1/shipments/${shipment.id}/legs`, {
      headers,
      data: {
        sequence,
        transportMode: 'ROAD',
        originLocationId: sequence === 1 ? a : b,
        destinationLocationId: b,
      },
    });
    expect(result.status()).toBe(201);
    ids.push(((await result.json()) as { data: { leg: Leg } }).data.leg.id);
  }
  const duplicate = await context.request.post(`/api/v1/shipments/${shipment.id}/legs`, {
    headers,
    data: { sequence: 1, transportMode: 'ROAD', originLocationId: a, destinationLocationId: b },
  });
  expect(duplicate.status()).toBe(409);
  const badDates = await context.request.patch(`/api/v1/legs/${ids[0]}`, {
    headers,
    data: { plannedDepartureAt: '2026-01-02T00:00:00Z', plannedArrivalAt: '2026-01-01T00:00:00Z' },
  });
  expect(badDates.status()).toBe(422);
  const air = await context.request.get('/api/v1/carriers?transportMode=AIR', { headers });
  const airId = ((await air.json()) as { data: { carriers: Array<{ id: string }> } }).data
    .carriers[0]!.id;
  const badCarrier = await context.request.post(`/api/v1/legs/${ids[0]}/events`, {
    headers,
    data: { eventType: 'CARRIER_ASSIGNED', metadata: { carrierId: airId } },
  });
  expect(badCarrier.status()).toBe(422);
  await page.goto(`/shipments/${shipment.id}?legs.page=2&events.page=2`);
  await expect(page.getByRole('button', { name: 'Leg 21', exact: true })).toBeVisible({
    timeout: 30000,
  });
  await expect(page.getByRole('button', { name: 'Plan shipment', exact: true })).toBeEnabled();
  await expect(page.locator('.history-panel .ant-pagination-item-active')).toHaveText('2');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Leg 21', exact: true })).toBeVisible({
    timeout: 30000,
  });
  await confirm(page, 'Plan shipment', `/api/v1/shipments/${shipment.id}`, { status: 'PLANNED' });
  const disconnected = await context.request.patch(`/api/v1/legs/${ids[20]}`, {
    headers,
    data: { destinationLocationId: a },
  });
  expect(disconnected.status()).toBe(422);
  const invalidJump = await context.request.post(`/api/v1/legs/${ids[0]}/events`, {
    headers,
    data: { eventType: 'LEG_STATUS_CHANGED', metadata: { status: 'COMPLETED' } },
  });
  expect(invalidJump.status()).toBe(422);
  const early = await context.request.patch(`/api/v1/shipments/${shipment.id}`, {
    headers,
    data: { status: 'IN_PROGRESS' },
  });
  expect(early.status()).toBe(200);
  const premature = await context.request.patch(`/api/v1/shipments/${shipment.id}`, {
    headers,
    data: { status: 'COMPLETED' },
  });
  expect(premature.status()).toBe(422);
  const cancel = await context.request.post(`/api/v1/legs/${ids[20]}/events`, {
    headers,
    data: { eventType: 'LEG_STATUS_CHANGED', metadata: { status: 'CANCELLED' } },
  });
  expect(cancel.status()).toBe(201);
  const reuse = await context.request.post(`/api/v1/shipments/${shipment.id}/legs`, {
    headers,
    data: { sequence: 21, transportMode: 'ROAD', originLocationId: b, destinationLocationId: b },
  });
  expect(reuse.status()).toBe(409);
  await page.reload();
  await page.getByRole('button', { name: 'Leg 21', exact: true }).click();
  await page.getByRole('button', { name: 'Edit leg', exact: true }).click();
  const modal = page.getByRole('dialog', { name: 'Edit leg', exact: true });
  await expect(modal.getByLabel('Sequence number')).toBeDisabled();
  await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
});

test('enforces customer and cross-organization leg access on the real backend', async ({
  page,
  context,
}) => {
  const headers = await login(page, 'customer');
  const north = await context.request.get(`/api/v1/shipments/${fixtureShipmentIds.north}/legs`, {
    headers,
  });
  expect(north.status()).toBe(404);
  const forbidden = await context.request.post(
    `/api/v1/shipments/${fixtureShipmentIds.south}/legs`,
    {
      headers,
      data: {
        sequence: 1,
        transportMode: 'ROAD',
        originLocationId: '55555555-5555-4555-8555-000000000003',
        destinationLocationId: '55555555-5555-4555-8555-000000000001',
      },
    },
  );
  expect(forbidden.status()).toBe(403);
  await page.goto(`/shipments/${fixtureShipmentIds.south}`);
  await expect(page.getByRole('heading', { name: 'SOUTH-REF-001', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Add leg', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Cancel shipment', exact: true })).toHaveCount(0);
});

test('creates a leg in its parent organization for a global administrator', async ({
  page,
  context,
}) => {
  const headers = await login(page, 'global');
  const created = await context.request.post('/api/v1/shipments', {
    headers,
    data: {
      referenceNumber: 'GLOBAL-LEG-SOUTH',
      organizationId: '22222222-2222-4222-8222-222222222222',
      originLocationId: '55555555-5555-4555-8555-000000000003',
      destinationLocationId: '55555555-5555-4555-8555-000000000001',
    },
  });
  expect(created.status()).toBe(201);
  const shipment = ((await created.json()) as { data: { shipment: Shipment } }).data.shipment;
  const scopes: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (['/api/v1/locations', '/api/v1/carriers'].includes(url.pathname))
      scopes.push(url.searchParams.get('organizationId') ?? 'missing');
  });
  await page.goto(`/shipments/${shipment.id}`);
  await page.getByRole('button', { name: 'Add leg', exact: true }).click();
  const modal = await settledDialog(page, 'Add leg');
  await choose(page, modal, 'Transport mode', 'Air');
  await reference(modal, 'Origin location', '55555555-5555-4555-8555-000000000003');
  await reference(modal, 'Destination location', '55555555-5555-4555-8555-000000000001');
  await reference(modal, 'Select a carrier');
  const saving = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `/api/v1/shipments/${shipment.id}/legs` &&
      response.request().method() === 'POST',
  );
  await modal.getByRole('button', { name: 'Save leg', exact: true }).click();
  const response = await saving;
  expect(response.status()).toBe(201);
  expect(response.request().postDataJSON()).not.toHaveProperty('organizationId');
  await expect(page.getByRole('dialog', { name: 'Leg 1', exact: true })).toBeVisible();
  expect(scopes.length).toBeGreaterThan(0);
  expect(scopes.every((scope) => scope === shipment.organizationId)).toBe(true);
});
