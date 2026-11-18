import { expect, test, type Page } from '@playwright/test';
import { fixtureOrganizations, fixturePassword } from './fixtures';

async function login(page: Page, role: string) {
  await page.goto('/login');
  await page.getByLabel('Email address', { exact: true }).fill(`${role}@frontend-e2e.test`);
  await page.getByLabel('Password', { exact: true }).fill(fixturePassword);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByText(`${role}@frontend-e2e.test`, { exact: true })).toBeVisible();
}

test.describe('real isolated reference catalogs', () => {
  test('dispatcher browses later pages, filters, creates private records and restores URL state', async ({
    page,
  }) => {
    test.setTimeout(75_000);
    await login(page, 'dispatcher');
    await page.getByRole('link', { name: 'Locations', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Locations', exact: true })).toBeVisible();
    await expect(page.getByText('Records: 127', { exact: true })).toBeVisible();
    await page.getByLabel('City (exact match)', { exact: true }).fill('Berlin');
    const filtered = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/v1/locations' &&
        new URL(response.url()).searchParams.get('city') === 'Berlin',
    );
    await page.getByRole('button', { name: 'Apply filters' }).click();
    expect((await filtered).status()).toBe(200);
    await expect(page).toHaveURL(/city=Berlin/);
    const laterPage = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/v1/locations' &&
        new URL(response.url()).searchParams.get('page') === '6',
    );
    for (let current = 2; current <= 6; current += 1) {
      await page.locator('.ant-pagination-next').click();
      await expect(page.locator('.ant-pagination-item-active')).toHaveText(String(current));
    }
    expect((await laterPage).status()).toBe(200);
    await expect(page).toHaveURL(/page=6/);
    await page.reload();
    await expect(page.locator('.ant-pagination-item-active')).toHaveText('6');
    await expect(page.getByLabel('City (exact match)', { exact: true })).toHaveValue('Berlin');

    await page.getByRole('button', { name: 'Create location', exact: true }).click();
    const modal = page.getByRole('dialog');
    await modal.getByLabel('Name', { exact: true }).fill('Dispatcher depot');
    await modal.getByLabel('Type', { exact: true }).click();
    await page.locator('.ant-select-dropdown').getByText('Warehouse', { exact: true }).click();
    await expect(modal.locator('.ant-select-selection-item')).toHaveText('Warehouse');
    await modal.getByLabel('Country code', { exact: true }).fill('de');
    await modal.getByRole('textbox', { name: 'City', exact: true }).fill('Berlin');
    await modal.getByLabel('Latitude', { exact: true }).fill('52.5');
    await modal.getByLabel('Longitude', { exact: true }).fill('13.4');
    const created = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/v1/locations' &&
        response.request().method() === 'POST',
    );
    await modal.getByRole('button', { name: 'Create', exact: true }).click();
    expect((await created).status()).toBe(201);
    await expect(page.getByText('Location created.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    await expect(page.getByText('Dispatcher depot', { exact: true })).toBeVisible();

    await page.getByRole('link', { name: 'Carriers', exact: true }).click();
    await page.getByRole('button', { name: 'Create carrier', exact: true }).click();
    await modal.getByLabel('Name', { exact: true }).fill('Dispatcher road partner');
    await modal.getByLabel('Transport mode', { exact: true }).click();
    await page.locator('.ant-select-dropdown').getByText('Road', { exact: true }).click();
    await expect(modal.locator('.ant-select-selection-item')).toHaveText('Road');
    const carrierCreated = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/v1/carriers' &&
        response.request().method() === 'POST',
    );
    await modal.getByRole('button', { name: 'Create', exact: true }).click();
    expect((await carrierCreated).status()).toBe(201);
    await expect(page.getByText('Dispatcher road partner', { exact: true })).toBeVisible();
    await expect(page.locator('.ant-spin-spinning')).toHaveCount(0);
    await page.screenshot({
      path: test.info().outputPath('carriers.png'),
      fullPage: true,
    });
    await page.setViewportSize({ width: 390, height: 844 });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
  });

  test('customers see their own and shared records without creation controls', async ({ page }) => {
    await login(page, 'customer');
    await page.goto('/locations?type=AIRPORT');
    await expect(page.getByText('South airport', { exact: true })).toBeVisible();
    await expect(page.getByText('Shared airport', { exact: true })).toBeVisible();
    await expect(page.getByText('North airport', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Create location', exact: true })).toHaveCount(0);
    await page.getByRole('link', { name: 'Carriers', exact: true }).click();
    await expect(page.getByText('South air partner', { exact: true })).toBeVisible();
    await expect(page.getByText('Shared air partner', { exact: true })).toBeVisible();
    await expect(page.getByText('North air partner', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Create carrier', exact: true })).toHaveCount(0);
  });

  test('global administrators filter by organization and explicitly choose creation ownership', async ({
    page,
  }) => {
    await login(page, 'global');
    await page.goto('/carriers?transportMode=AIR');
    await expect(page.getByText('North air partner', { exact: true })).toBeVisible();
    await expect(page.getByText('South air partner', { exact: true })).toBeVisible();
    await page
      .getByLabel('Organization ID (optional)', { exact: true })
      .fill(fixtureOrganizations.south);
    await page.getByRole('button', { name: 'Apply filters' }).click();
    await expect(page.getByText('North air partner', { exact: true })).toHaveCount(0);
    await expect(page.getByText('Shared air partner', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Create carrier', exact: true }).click();
    const modal = page.getByRole('dialog');
    await expect(modal.getByLabel('Owner organization ID', { exact: true })).toHaveValue(
      fixtureOrganizations.south,
    );
    await modal.getByLabel('Name', { exact: true }).fill('Global south air partner');
    await modal.getByLabel('Transport mode', { exact: true }).click();
    await page.locator('.ant-select-dropdown').getByText('Air', { exact: true }).click();
    const created = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/v1/carriers' &&
        response.request().method() === 'POST',
    );
    await modal.getByRole('button', { name: 'Create', exact: true }).click();
    const response = await created;
    expect(response.status()).toBe(201);
    const body = (await response.json()) as { data: { carrier: { organizationId: string } } };
    expect(body.data.carrier.organizationId).toBe(fixtureOrganizations.south);
    await expect(page.getByText('Global south air partner', { exact: true })).toBeVisible();
  });
});
