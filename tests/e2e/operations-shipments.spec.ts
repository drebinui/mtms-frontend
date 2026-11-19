import { expect, test, type Page } from '@playwright/test';
import type { CreateShipment, Shipment } from '../../src/interfaces/api';
import {
  fixtureLocationIds,
  fixtureOrganizations,
  fixturePassword,
  fixtureShipmentIds,
} from './fixtures';

// Keep operation files before real-auth.spec.ts, whose last case exhausts the auth rate limit.
async function login(page: Page, role: string) {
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
  return ((await result.json()) as { data: { accessToken: string } }).data.accessToken;
}
async function selectLocation(page: Page, name: string, pageNumber = 1, index = 0) {
  const control = page
    .locator('.reference-select')
    .filter({ has: page.getByRole('combobox', { name, exact: true }) });
  await control.locator('.ant-select-selector').click();
  await expect(control.getByRole('combobox', { name, exact: true })).toHaveAttribute(
    'aria-expanded',
    'true',
  );
  if (pageNumber > 1) {
    const changedPage = page.waitForResponse((response) => {
      const url = new URL(response.url());
      return (
        url.pathname === '/api/v1/locations' &&
        url.searchParams.get('page') === String(pageNumber) &&
        url.searchParams.get('pageSize') === '20'
      );
    });
    await control.locator('.reference-pagination input').fill(String(pageNumber));
    await control.locator('.reference-pagination input').press('Enter');
    expect((await changedPage).status()).toBe(200);
    await expect(control.locator('.reference-pagination input')).toHaveValue(String(pageNumber));
  }
  await expect(control.locator('.ant-select-loading')).toHaveCount(0);
  const option = control
    .locator('.ant-select-dropdown .ant-select-item-option:not(.ant-select-item-option-selected)')
    .nth(index);
  const label = await option.getAttribute('title');
  expect(label).toBeTruthy();
  await option.click();
  await expect(control.locator('.ant-select-selection-item')).toHaveText(label!);
  return label!.slice(-36);
}

test.describe('real isolated shipment operations', () => {
  test('lists later pages and restores exact reference/status filters from the URL', async ({
    page,
  }) => {
    await login(page, 'admin');
    await page.getByRole('link', { name: 'Shipments', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Shipments', exact: true })).toBeVisible();
    await page.getByLabel('Status', { exact: true }).click();
    await page.locator('.ant-select-dropdown').getByText('Draft', { exact: true }).click();
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
    await expect(page.getByText('Records: 45', { exact: true })).toBeVisible();
    await page.locator('.ant-pagination-next').click();
    await expect(page.locator('.ant-pagination-item-active')).toHaveText('2');
    await page.reload();
    await expect(page.locator('.ant-pagination-item-active')).toHaveText('2');
    await expect(page).toHaveURL(/status=DRAFT/);
    await page.getByLabel('Reference number (exact match)', { exact: true }).fill('north-ref-001');
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
    await expect(page.getByText('No matching shipments.', { exact: true })).toBeVisible();
    await page.getByLabel('Reference number (exact match)', { exact: true }).fill('NORTH-REF-001');
    await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
    await expect(page.getByRole('link', { name: 'NORTH-REF-001', exact: true })).toBeVisible();
    await expect(page).toHaveURL(/page=1/);
    await expect(page.getByText('Times shown in UTC.', { exact: true })).toBeVisible();
    await expect(page.locator('.ant-spin-spinning')).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath('shipments-list.png'), fullPage: true });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  });

  test('creates a draft with a later-page location, reloads it and sends a minimal metadata patch', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    await login(page, 'dispatcher');
    await page.getByRole('link', { name: 'Shipments', exact: true }).click();
    await page.getByRole('button', { name: 'Create shipment', exact: true }).click();
    await page.getByLabel('Reference number', { exact: true }).fill(' E2E-NEW-DRAFT ');
    await page.getByLabel('Description', { exact: true }).fill('Draft description');
    await selectLocation(page, 'Origin location');
    const destination = await selectLocation(page, 'Destination location', 1, 1);
    const origin = await selectLocation(page, 'Origin location', 6);
    await expect(page.getByRole('heading', { name: 'Create shipment', exact: true })).toBeVisible();
    const created = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/v1/shipments' &&
        response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Create draft', exact: true }).click();
    const createdResponse = await created;
    expect(createdResponse.status()).toBe(201);
    const input = createdResponse.request().postDataJSON() as CreateShipment;
    expect(Object.keys(input).sort()).toEqual([
      'description',
      'destinationLocationId',
      'originLocationId',
      'referenceNumber',
    ]);
    expect(input).toMatchObject({
      referenceNumber: 'E2E-NEW-DRAFT',
      originLocationId: origin,
      destinationLocationId: destination,
    });
    const saved = ((await createdResponse.json()) as { data: { shipment: Shipment } }).data
      .shipment;
    expect(saved.status).toBe('DRAFT');
    expect(saved.organizationId).toBe(fixtureOrganizations.north);
    await expect(page.getByRole('heading', { name: 'E2E-NEW-DRAFT', exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('heading', { name: 'E2E-NEW-DRAFT', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Edit metadata', exact: true }).click();
    const modal = page.getByRole('dialog');
    await modal.getByLabel('Reference number', { exact: true }).fill('E2E-UPDATED-DRAFT');
    await modal.getByLabel('Description', { exact: true }).fill('');
    const patched = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/v1/shipments/${saved.id}` &&
        response.request().method() === 'PATCH',
    );
    await modal.getByRole('button', { name: 'Save changes', exact: true }).click();
    const patchResponse = await patched;
    expect(patchResponse.status()).toBe(200);
    expect(patchResponse.request().postDataJSON()).toEqual({
      referenceNumber: 'E2E-UPDATED-DRAFT',
      description: null,
    });
    await expect(
      page.getByRole('heading', { name: 'E2E-UPDATED-DRAFT', exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole('heading', { name: 'E2E-UPDATED-DRAFT', exact: true }),
    ).toBeVisible();
    await expect(page.getByText('No description provided.', { exact: true })).toBeVisible();
    await expect(page.locator('.ant-spin-spinning')).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath('shipment-detail.png'), fullPage: true });
    await page.getByRole('link', { name: 'Back to shipments', exact: true }).click();
    await expect(page.getByRole('link', { name: 'E2E-UPDATED-DRAFT', exact: true })).toBeVisible();
  });

  test('keeps customers read-only and treats foreign and missing shipment links identically', async ({
    page,
    context,
  }) => {
    const token = await login(page, 'customer');
    const headers = { Authorization: `Bearer ${token}` };
    const forbiddenCreate = await context.request.post('/api/v1/shipments', {
      headers,
      data: {
        referenceNumber: 'FORBIDDEN',
        originLocationId: fixtureLocationIds.south,
        destinationLocationId: fixtureLocationIds.shared,
      },
    });
    expect(forbiddenCreate.status()).toBe(403);
    const forbiddenPatch = await context.request.patch(
      `/api/v1/shipments/${fixtureShipmentIds.south}`,
      { headers, data: { description: 'Forbidden change' } },
    );
    expect(forbiddenPatch.status()).toBe(403);
    await page.getByRole('link', { name: 'Shipments', exact: true }).click();
    await expect(page.getByRole('link', { name: 'SOUTH-REF-001', exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Create shipment', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'NORTH-REF-001', exact: true })).toHaveCount(0);
    await page.getByRole('link', { name: 'SOUTH-REF-001', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Edit metadata', exact: true })).toHaveCount(0);
    for (const id of [fixtureShipmentIds.north, '77777777-7777-4777-8777-999999999999']) {
      await page.goto(`/shipments/${id}`);
      await expect(page.getByText('Shipment unavailable', { exact: true })).toBeVisible();
      await expect(
        page.getByText('This shipment does not exist or is not available to your account.', {
          exact: true,
        }),
      ).toBeVisible();
      await expect(page.getByText('NORTH-REF-001', { exact: true })).toHaveCount(0);
    }
    await page.goto('/shipments/new');
    await expect(
      page.getByText('This area is not available to your account', { exact: true }),
    ).toBeVisible();
  });

  test('uses the selected organization for global creation and the shipment owner for editing', async ({
    page,
    browserName,
  }) => {
    test.setTimeout(browserName === 'webkit' ? 150_000 : 75_000);
    await login(page, 'global');
    await page.goto('/shipments?organizationId=' + fixtureOrganizations.south);
    await expect(page.getByRole('link', { name: 'SOUTH-REF-001', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: 'NORTH-REF-001', exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Create shipment', exact: true }).click();
    await expect(page.getByLabel('Owner organization ID', { exact: true })).toHaveValue(
      fixtureOrganizations.south,
    );
    await page.getByLabel('Reference number', { exact: true }).fill('GLOBAL-SOUTH-DRAFT');
    await selectLocation(page, 'Origin location');
    await selectLocation(page, 'Destination location', 1, 1);
    const created = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/v1/shipments' &&
        response.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Create draft', exact: true }).click();
    const response = await created;
    expect(response.status()).toBe(201);
    expect((response.request().postDataJSON() as CreateShipment).organizationId).toBe(
      fixtureOrganizations.south,
    );
    const record = ((await response.json()) as { data: { shipment: Shipment } }).data.shipment;
    expect(record.organizationId).toBe(fixtureOrganizations.south);
    await page.getByRole('button', { name: 'Edit metadata', exact: true }).click();
    const modal = page.getByRole('dialog');
    await expect(modal.getByText(fixtureOrganizations.south, { exact: true })).toBeVisible();
    await expect(modal.getByLabel('Owner organization ID', { exact: true })).toHaveCount(0);
    await modal.getByLabel('Description', { exact: true }).fill('Updated by global administrator');
    const patch = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/v1/shipments/${record.id}` &&
        response.request().method() === 'PATCH',
    );
    await modal.getByRole('button', { name: 'Save changes', exact: true }).click();
    const updated = await patch;
    expect(updated.status()).toBe(200);
    expect(updated.request().postDataJSON()).toEqual({
      description: 'Updated by global administrator',
    });
    await expect(page.getByText('Shipment updated.', { exact: true })).toBeVisible();
  });

  test('edits completed shipment metadata without issuing a lifecycle command', async ({
    page,
  }) => {
    await login(page, 'dispatcher');
    await page.goto(`/shipments/${fixtureShipmentIds.completed}`);
    await expect(
      page.locator('.catalog-heading').getByText('Completed', { exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Edit metadata', exact: true }).click();
    const modal = page.getByRole('dialog');
    await expect(modal.getByRole('combobox', { name: 'Status', exact: true })).toHaveCount(0);
    await modal.getByLabel('Reference number', { exact: true }).fill('NORTH-COMPLETED-RENAMED');
    const patch = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/v1/shipments/${fixtureShipmentIds.completed}` &&
        response.request().method() === 'PATCH',
    );
    await modal.getByRole('button', { name: 'Save changes', exact: true }).click();
    const response = await patch;
    expect(response.status()).toBe(200);
    expect(response.request().postDataJSON()).toEqual({
      referenceNumber: 'NORTH-COMPLETED-RENAMED',
    });
    expect(((await response.json()) as { data: { shipment: Shipment } }).data.shipment.status).toBe(
      'COMPLETED',
    );
    await expect(
      page.getByRole('heading', { name: 'NORTH-COMPLETED-RENAMED', exact: true }),
    ).toBeVisible();
  });
});
