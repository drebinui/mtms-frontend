import { randomUUID } from 'node:crypto';
import { expect, test, type Page, type Locator } from '@playwright/test';
import { fixtureOrganizations, fixturePassword } from './fixtures';
import type { CreateUser, ManagedUser, User } from '../../src/interfaces/api';
test.use({ actionTimeout: 15000 });
async function login(page: Page, role: string) {
  await page.goto('/login');
  await page.getByLabel('Email address', { exact: true }).fill(`${role}@frontend-e2e.test`);
  await page.getByLabel('Password', { exact: true }).fill(fixturePassword);
  const logged = page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/v1/auth/login' && r.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  const response = await logged;
  expect(response.status()).toBe(200);
  await expect(page.getByText(`${role}@frontend-e2e.test`, { exact: true })).toBeVisible();
  const data = ((await response.json()) as { data: { accessToken: string; user: User } }).data;
  return { headers: { Authorization: 'Bearer ' + data.accessToken }, user: data.user };
}
async function dialog(page: Page) {
  const modal = page.getByRole('dialog', { name: 'Create user', exact: true });
  await expect(modal).toBeVisible();
  await expect(modal).not.toHaveClass(/ant-zoom-(appear|enter)/);
  return modal;
}
async function choose(page: Page, root: Locator, name: string, label: string) {
  const control = root
    .locator('.ant-select')
    .filter({ has: page.getByRole('combobox', { name, exact: true }) });
  await control.locator('.ant-select-selector').click();
  const popup = page.locator('.ant-select-dropdown:visible');
  await expect(popup).toBeVisible();
  await expect(popup).not.toHaveClass(/ant-slide-up-(appear|enter)/);
  await popup.getByText(label, { exact: true }).click();
}
async function fill(
  page: Page,
  modal: Locator,
  email: string,
  role: string,
  password = fixturePassword,
) {
  await modal.getByLabel('First name', { exact: true }).fill(' New ');
  await modal.getByLabel('Last name', { exact: true }).fill(' Operator ');
  await modal.getByLabel('Email address', { exact: true }).fill(email);
  await choose(page, modal, 'Role', role);
  await modal.getByLabel('Password', { exact: true }).fill(password);
}
function saveResponse(page: Page) {
  return page.waitForResponse(
    (r) => new URL(r.url()).pathname === '/api/v1/users' && r.request().method() === 'POST',
  );
}

test('company admin browses later pages, creates in own scope, handles conflicts and signs out from a read-only profile', async ({
  page,
  request,
  browserName,
}) => {
  test.setTimeout(browserName === 'webkit' ? 240000 : 150000);
  const { headers, user } = await login(page, 'admin');
  let me = 0;
  const directoryQueries: URL[] = [];
  page.on('request', (r) => {
    const url = new URL(r.url());
    if (url.pathname === '/api/v1/users' && r.method() === 'GET') directoryQueries.push(url);
    if (url.pathname === '/api/v1/users/me') me++;
  });
  await page.getByRole('link', { name: 'Users', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Users', exact: true })).toBeVisible();
  await expect(page.getByText('Your organization', { exact: true })).toBeVisible();
  await page.locator('.users-page .ant-pagination-next').click();
  await expect(page.locator('.ant-pagination-item-active')).toHaveText('2');
  await page.reload();
  await expect(page.locator('.ant-pagination-item-active')).toHaveText('2');
  await page
    .getByLabel('Email address (exact match)', { exact: true })
    .fill(' NORTH-USER-121@FRONTEND-E2E.TEST ');
  await choose(page, page.locator('#user-filters'), 'Role', 'Customer');
  await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
  await expect(page.getByText('north-user-121@frontend-e2e.test', { exact: true })).toBeVisible();
  await expect(page.getByText('Records: 1', { exact: true })).toBeVisible();
  await expect(page).toHaveURL(/page=1/);
  await page.getByRole('button', { name: 'Create user', exact: true }).click();
  let modal = await dialog(page);
  await expect(modal.getByLabel('Owner organization ID', { exact: true })).toHaveCount(0);
  await expect(modal.getByText(fixtureOrganizations.north, { exact: true })).toBeVisible();
  const roleControl = modal
    .locator('.ant-select')
    .filter({ has: page.getByRole('combobox', { name: 'Role', exact: true }) });
  await roleControl.locator('.ant-select-selector').click();
  await expect(
    roleControl.locator('.ant-select-dropdown').getByText('Global administrator', { exact: true }),
  ).toHaveCount(0);
  await modal.getByRole('combobox', { name: 'Role', exact: true }).press('Escape');
  const email = `company-${randomUUID()}@frontend-e2e.test`;
  const password = ' Initial password with spaces ';
  await fill(page, modal, email.toUpperCase(), 'Dispatcher', password);
  const saving = saveResponse(page);
  await modal.getByRole('button', { name: 'Create account', exact: true }).click();
  const response = await saving;
  expect(response.status()).toBe(201);
  const body = response.request().postDataJSON() as CreateUser;
  expect(body).toEqual({
    firstName: 'New',
    lastName: 'Operator',
    email,
    password,
    role: 'dispatcher',
  });
  const created = ((await response.json()) as { data: { user: ManagedUser } }).data.user;
  expect(created.organizationId).toBe(fixtureOrganizations.north);
  expect(created).not.toHaveProperty('password');
  await expect(modal).toHaveCount(0);
  await expect(page.getByText(`User ${email} created.`, { exact: true })).toBeVisible();
  await expect(page.getByText('Records: 1', { exact: true })).toBeVisible();
  const account = await request.post('/api/v1/auth/login', { data: { email, password } });
  expect(account.status()).toBe(200);
  await page.getByRole('button', { name: 'Create user', exact: true }).click();
  modal = await dialog(page);
  await fill(page, modal, email, 'Customer', password);
  const conflict = saveResponse(page);
  await modal.getByRole('button', { name: 'Create account', exact: true }).click();
  expect((await conflict).status()).toBe(409);
  await expect(
    modal.getByText('This email address is already in use.', { exact: true }),
  ).toBeVisible();
  await expect(modal.getByLabel('Password', { exact: true })).toHaveValue(password);
  await modal.getByRole('button', { name: 'Cancel', exact: true }).click();
  expect(
    (
      await request.get('/api/v1/users?organizationId=' + fixtureOrganizations.south, { headers })
    ).status(),
  ).toBe(403);
  const blocked = {
    firstName: 'Blocked',
    lastName: 'Account',
    email: `blocked-${randomUUID()}@frontend-e2e.test`,
    password: fixturePassword,
    role: 'customer',
  };
  expect(
    (
      await request.post('/api/v1/users', {
        headers,
        data: { ...blocked, organizationId: fixtureOrganizations.south },
      })
    ).status(),
  ).toBe(403);
  expect(
    (
      await request.post('/api/v1/users', { headers, data: { ...blocked, role: 'super_admin' } })
    ).status(),
  ).toBe(403);
  expect(directoryQueries.length).toBeGreaterThan(0);
  expect(directoryQueries.every((url) => !url.searchParams.has('organizationId'))).toBe(true);
  const beforeMe = me;
  await page.getByRole('link', { name: 'My profile', exact: true }).click();
  const main = page.getByRole('main');
  await expect(main.getByRole('heading', { name: 'My profile', exact: true })).toBeVisible();
  await expect(main.getByText(user.email, { exact: true })).toBeVisible();
  await expect(main.getByText(user.id, { exact: true })).toBeVisible();
  await expect(main.getByRole('textbox')).toHaveCount(0);
  expect(me).toBe(beforeMe);
  await page.screenshot({ path: test.info().outputPath('profile.png'), fullPage: true });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await main.getByRole('button', { name: 'Sign out', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  expect((await request.get('/api/v1/users', { headers })).status()).toBe(401);
});

test('global admin requires an explicit owner, recovers from unknown organizations and creates any permitted role under that owner', async ({
  page,
  browserName,
}) => {
  test.setTimeout(browserName === 'webkit' ? 180000 : 120000);
  const { user } = await login(page, 'global');
  await page.getByRole('link', { name: 'Users', exact: true }).click();
  await expect(page.getByText('All organizations', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Create user', exact: true }).click();
  const modal = await dialog(page);
  await expect(modal.getByLabel('Owner organization ID', { exact: true })).toHaveValue('');
  const email = `global-${randomUUID()}@frontend-e2e.test`;
  await fill(page, modal, email, 'Global administrator');
  let posts = 0;
  page.on('request', (r) => {
    if (new URL(r.url()).pathname === '/api/v1/users' && r.method() === 'POST') posts++;
  });
  await modal.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(modal.getByText('Enter a valid organization UUID.', { exact: true })).toBeVisible();
  expect(posts).toBe(0);
  await modal
    .getByLabel('Owner organization ID', { exact: true })
    .fill('99999999-9999-4999-8999-999999999999');
  await modal.getByLabel('Owner organization ID', { exact: true }).press('Tab');
  await expect(modal.getByText('Enter a valid organization UUID.', { exact: true })).toHaveCount(0);
  await expect(modal.locator('.ant-form-item-is-validating')).toHaveCount(0);
  const missing = saveResponse(page);
  await modal.getByRole('button', { name: 'Create account', exact: true }).press('Enter');
  expect((await missing).status()).toBe(404);
  await expect(
    modal.getByText('The owner organization was not found. Check its UUID.', { exact: true }),
  ).toBeVisible();
  await expect(modal.getByLabel('Password', { exact: true })).toHaveValue(fixturePassword);
  await modal.getByLabel('Owner organization ID', { exact: true }).fill(fixtureOrganizations.south);
  const saving = saveResponse(page);
  await modal.getByRole('button', { name: 'Create account', exact: true }).click();
  const response = await saving;
  expect(response.status()).toBe(201);
  expect(response.request().postDataJSON()).toMatchObject({
    organizationId: fixtureOrganizations.south,
    role: 'super_admin',
  });
  const created = ((await response.json()) as { data: { user: ManagedUser } }).data.user;
  expect(created.organizationId).toBe(fixtureOrganizations.south);
  await expect(modal).toHaveCount(0);
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await page
    .getByLabel('Organization ID (optional)', { exact: true })
    .fill(fixtureOrganizations.south);
  await page.getByRole('button', { name: 'Apply filters', exact: true }).click();
  await expect(page.getByText('Selected organization', { exact: true })).toBeVisible();
  await expect(page.getByText('admin@frontend-e2e.test', { exact: true })).toHaveCount(0);
  await expect(page).toHaveURL(new RegExp('organizationId=' + fixtureOrganizations.south));
  await page.reload();
  await expect(page.getByText('Selected organization', { exact: true })).toBeVisible();
  await expect(page.getByText(email, { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Refresh', exact: true })).not.toHaveClass(
    /ant-btn-loading/,
  );
  await page.screenshot({ path: test.info().outputPath('users-context.png'), fullPage: true });
  await page.getByRole('button', { name: 'Create user', exact: true }).click();
  const selected = await dialog(page);
  await expect(selected.getByLabel('Owner organization ID', { exact: true })).toHaveValue(
    fixtureOrganizations.south,
  );
  await selected.getByRole('button', { name: 'Cancel', exact: true }).click();
  await page.getByRole('link', { name: 'My profile', exact: true }).click();
  await expect(
    page.getByRole('main').getByText(user.organizationId, { exact: true }),
  ).toBeVisible();
  await choose(page, page.locator('.workspace-header'), 'Language', 'Русский');
  await expect(page.getByRole('heading', { name: 'Мой профиль', exact: true })).toBeVisible();
});

for (const role of ['dispatcher', 'customer'])
  test(`${role} has profile access but no user administration or directory requests`, async ({
    page,
    request,
  }) => {
    test.setTimeout(90000);
    const { headers, user } = await login(page, role);
    await expect(page.getByRole('link', { name: 'Users', exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'My profile', exact: true })).toBeVisible();
    let gets = 0;
    page.on('request', (r) => {
      if (new URL(r.url()).pathname === '/api/v1/users' && r.method() === 'GET') gets++;
    });
    await page.goto('/users');
    await expect(
      page.getByText('This area is not available to your account', { exact: true }),
    ).toBeVisible();
    expect(gets).toBe(0);
    expect((await request.get('/api/v1/users', { headers })).status()).toBe(403);
    expect(
      (
        await request.post('/api/v1/users', {
          headers,
          data: {
            email: `forbidden-${randomUUID()}@frontend-e2e.test`,
            firstName: 'Blocked',
            lastName: 'User',
            password: fixturePassword,
            role: 'customer',
          },
        })
      ).status(),
    ).toBe(403);
    await page.goto('/profile');
    await expect(page.getByRole('main').getByText(user.email, { exact: true })).toBeVisible();
    await expect(page.getByRole('main').getByRole('textbox')).toHaveCount(0);
  });
