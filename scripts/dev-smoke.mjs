import { randomBytes, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { chromium, expect, request } from '@playwright/test';

// This is a public DEV acceptance journey, never the destructive fixture harness.
const local = process.env.MTMS_DEV_SMOKE_LOCAL === '1';
const origin = local ? 'https://localhost:8443' : 'https://dev.mtmls.online';
const createPilot = process.argv.length === 3 && process.argv[2] === '--create-pilot';
if (process.argv.length > 2 && !createPilot) {
  console.error('Usage: node scripts/dev-smoke.mjs [--create-pilot]');
  process.exit(2);
}
const check = expect.configure({ timeout: 15000 });
const compatibility = JSON.parse(
  await readFile(new URL('../ops/frontend/compatibility.json', import.meta.url)),
);
let stage = 'public HTTPS delivery';
let browser;
const contexts = [];
const apiContexts = [];
function saved(page, path, method = 'POST') {
  return page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === path && response.request().method() === method,
  );
}
async function dialog(page, name) {
  const modal = page.getByRole('dialog', { name, exact: true });
  await check(modal).toBeVisible();
  const drawer = modal.locator('xpath=ancestor::*[contains(@class,"ant-drawer-content-wrapper")]');
  if (await drawer.count())
    await check(drawer).not.toHaveClass(/ant-drawer-panel-motion-\w+-(appear|enter)/);
  else await check(modal).not.toHaveClass(/ant-zoom-(appear|enter)/);
  return modal;
}
async function reference(page, root, name, id) {
  const control = root
    .locator('.reference-select')
    .filter({ has: page.getByRole('combobox', { name, exact: true }) });
  await control.locator('.ant-select-selector').click();
  const popup = control.locator('.ant-select-dropdown');
  await check(popup).toBeVisible();
  await check(popup).not.toHaveClass(/ant-slide-up-(appear|enter)/);
  await check(control.locator('.ant-select-loading')).toHaveCount(0);
  await control.locator(`.ant-select-item-option[title$="${id}"]`).click();
}
async function choose(page, root, name, label) {
  await root
    .locator('.ant-select')
    .filter({ has: page.getByRole('combobox', { name, exact: true }) })
    .locator('.ant-select-selector')
    .click();
  const popup = page.locator('.ant-select-dropdown:visible');
  await check(popup).toBeVisible();
  await check(popup).not.toHaveClass(/ant-slide-up-(appear|enter)/);
  await popup.getByText(label, { exact: true }).click();
}
async function command(page, label, path, method) {
  await page.getByRole('button', { name: label, exact: true }).click();
  const modal = await dialog(page, label);
  const changing = saved(page, path, method);
  await modal.getByRole('button', { name: 'Confirm action', exact: true }).click();
  check((await changing).status()).toBe(method === 'PATCH' ? 200 : 201);
  await check(modal).toHaveCount(0);
}
async function newContext() {
  const context = await browser.newContext({ baseURL: origin, ignoreHTTPSErrors: local });
  context.setDefaultTimeout(15000);
  contexts.push(context);
  return context;
}
async function login(context, email, password) {
  const page = await context.newPage();
  await page.goto('/login');
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  const signingIn = saved(page, '/api/v1/auth/login');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  check((await signingIn).status()).toBe(200);
  await check(page.getByText(email, { exact: true })).toBeVisible();
  return page;
}
try {
  const publicApi = await request.newContext({ baseURL: origin, ignoreHTTPSErrors: local });
  apiContexts.push(publicApi);
  check((await publicApi.get('/healthz')).status()).toBe(200);
  const release = await (await publicApi.get('/release.json')).json();
  check(release.backendRevision).toBe(compatibility.backendRevision);
  check(release.frontendRevision).toMatch(
    local ? /^(working-tree|[a-f0-9]{40})$/ : /^[a-f0-9]{40}$/,
  );
  check((await publicApi.get('/assets/dev-smoke-missing.js')).status()).toBe(404);
  const missingApi = await publicApi.get('/api/v1/dev-smoke-missing');
  check(missingApi.status()).toBe(404);
  check(missingApi.headers()['content-type']).toContain('application/json');
  browser = await chromium.launch();
  const adminContext = await newContext();
  const adminPage = await adminContext.newPage();
  await adminPage.goto('/login');
  await check(adminPage.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
  check(await adminPage.evaluate(() => globalThis.isSecureContext)).toBe(true);
  if (!createPilot) {
    console.log(JSON.stringify({ result: 'DEV HTTPS delivery passed', release }));
  } else {
    stage = 'dedicated company signup and shared-cookie restoration';
    const suffix = randomUUID();
    const password = randomBytes(32).toString('base64url');
    const adminEmail = `admin-${suffix}@frontend-dev.test`;
    await adminPage.goto('/signup');
    for (const [label, value] of [
      ['Company name', `DEV acceptance ${suffix}`],
      ['First name', 'DEV'],
      ['Last name', 'Operator'],
      ['Email address', adminEmail],
      ['Password', password],
    ])
      await adminPage.getByLabel(label, { exact: true }).fill(value);
    const signingUp = saved(adminPage, '/api/v1/auth/signup');
    await adminPage.getByRole('button', { name: 'Create workspace', exact: true }).click();
    const signedUp = await signingUp;
    check(signedUp.status()).toBe(201);
    const identity = (await signedUp.json()).data;
    const headers = { Authorization: `Bearer ${identity.accessToken}` };
    await check(adminPage.getByText(adminEmail, { exact: true })).toBeVisible();
    const cookie = (await adminContext.cookies()).find((item) => item.name === 'refresh_token');
    check(cookie).toMatchObject({
      secure: true,
      httpOnly: true,
      sameSite: 'Strict',
      path: '/api/v1/auth',
    });
    const observer = await adminContext.newPage();
    await Promise.all([adminPage.reload(), observer.goto('/profile')]);
    await check(observer.getByRole('main').getByText(adminEmail, { exact: true })).toBeVisible();
    await check(adminPage.getByText(adminEmail, { exact: true })).toBeVisible();

    stage = 'company user provisioning';
    const users = {};
    await adminPage.goto('/users');
    for (const [role, label] of [
      ['dispatcher', 'Dispatcher'],
      ['customer', 'Customer'],
    ]) {
      const email = `${role}-${suffix}@frontend-dev.test`;
      await adminPage.getByRole('button', { name: 'Create user', exact: true }).click();
      const modal = await dialog(adminPage, 'Create user');
      for (const [field, value] of [
        ['First name', 'DEV'],
        ['Last name', label],
        ['Email address', email],
        ['Password', password],
      ])
        await modal.getByLabel(field, { exact: true }).fill(value);
      await choose(adminPage, modal, 'Role', label);
      const creating = saved(adminPage, '/api/v1/users');
      await modal.getByRole('button', { name: 'Create account', exact: true }).click();
      check((await creating).status()).toBe(201);
      await check(modal).toHaveCount(0);
      users[role] = email;
    }

    stage = 'dedicated cross-organization boundary';
    const foreignApi = await request.newContext({ baseURL: origin, ignoreHTTPSErrors: local });
    apiContexts.push(foreignApi);
    const foreign = await foreignApi.post('/api/v1/auth/signup', {
      data: {
        organizationName: `DEV boundary ${suffix}`,
        firstName: 'DEV',
        lastName: 'Boundary',
        email: `foreign-${suffix}@frontend-dev.test`,
        password,
      },
    });
    check(foreign.status()).toBe(201);
    const foreignIdentity = (await foreign.json()).data;
    check(
      (
        await adminContext.request.get(
          `/api/v1/users?organizationId=${foreignIdentity.user.organizationId}`,
          { headers },
        )
      ).status(),
    ).toBe(403);

    stage = 'private reference creation';
    const locations = [];
    for (const [name, latitude, longitude] of [
      ['Origin', 52.52, 13.405],
      ['Destination', 53.55, 9.99],
    ]) {
      const result = await adminContext.request.post('/api/v1/locations', {
        headers,
        data: {
          name: `DEV ${name} ${suffix}`,
          type: 'CITY',
          countryCode: 'DE',
          latitude,
          longitude,
        },
      });
      check(result.status()).toBe(201);
      locations.push((await result.json()).data.location);
    }
    const carrierResponse = await adminContext.request.post('/api/v1/carriers', {
      headers,
      data: { name: `DEV carrier ${suffix}`, transportMode: 'ROAD' },
    });
    check(carrierResponse.status()).toBe(201);
    const carrier = (await carrierResponse.json()).data.carrier;

    stage = 'dispatcher shipment and leg creation';
    const dispatcherContext = await newContext();
    const operator = await login(dispatcherContext, users.dispatcher, password);
    await check(operator.getByRole('link', { name: 'Users', exact: true })).toHaveCount(0);
    await operator.goto('/shipments/new');
    await operator.getByLabel('Reference number', { exact: true }).fill(`DEV-${suffix}`);
    await reference(operator, operator.locator('main'), 'Origin location', locations[0].id);
    await reference(operator, operator.locator('main'), 'Destination location', locations[1].id);
    const creatingShipment = saved(operator, '/api/v1/shipments');
    await operator.getByRole('button', { name: 'Create draft', exact: true }).click();
    const createdShipment = await creatingShipment;
    check(createdShipment.status()).toBe(201);
    const shipment = (await createdShipment.json()).data.shipment;
    await check(operator.getByText('Live updates connected', { exact: true })).toBeVisible({
      timeout: 30000,
    });
    await operator.getByRole('button', { name: 'Add leg', exact: true }).click();
    const legModal = await dialog(operator, 'Add leg');
    await choose(operator, legModal, 'Transport mode', 'Road');
    await reference(operator, legModal, 'Origin location', locations[0].id);
    await reference(operator, legModal, 'Destination location', locations[1].id);
    const creatingLeg = saved(operator, `/api/v1/shipments/${shipment.id}/legs`);
    await legModal.getByRole('button', { name: 'Save leg', exact: true }).click();
    const createdLeg = await creatingLeg;
    check(createdLeg.status()).toBe(201);
    const leg = (await createdLeg.json()).data.leg;
    await dialog(operator, 'Leg 1');
    await operator.getByRole('button', { name: 'Assign or clear carrier', exact: true }).click();
    const assignment = await dialog(operator, 'Assign or clear carrier');
    await reference(operator, assignment, 'Select a carrier', carrier.id);
    const assigning = saved(operator, `/api/v1/legs/${leg.id}/events`);
    await assignment.getByRole('button', { name: 'Confirm action', exact: true }).click();
    check((await assigning).status()).toBe(201);
    await check(assignment).toHaveCount(0);
    await operator
      .getByRole('dialog', { name: 'Leg 1', exact: true })
      .getByRole('button', { name: 'Close', exact: true })
      .click();

    stage = 'customer permissions and HTTPS realtime convergence';
    const customerContext = await newContext();
    const customer = await login(customerContext, users.customer, password);
    await customer.goto(`/shipments/${shipment.id}`);
    await check(customer.getByText('Live updates connected', { exact: true })).toBeVisible({
      timeout: 30000,
    });
    await check(customer.getByRole('button', { name: 'Edit metadata', exact: true })).toHaveCount(
      0,
    );
    await check(customer.getByRole('button', { name: 'Add leg', exact: true })).toHaveCount(0);
    await observer.goto(`/shipments/${shipment.id}`);
    await check(observer.getByText('Live updates connected', { exact: true })).toBeVisible({
      timeout: 30000,
    });
    await operator.getByRole('button', { name: 'Edit metadata', exact: true }).click();
    const editor = await dialog(operator, 'Edit metadata');
    const description = `DEV HTTPS update ${suffix}`;
    await editor.getByLabel('Description', { exact: true }).fill(description);
    const editing = saved(operator, `/api/v1/shipments/${shipment.id}`, 'PATCH');
    await editor.getByRole('button', { name: 'Save changes', exact: true }).click();
    check((await editing).status()).toBe(200);
    await check(editor).toHaveCount(0);
    await check(observer.getByText(description, { exact: true })).toBeVisible();
    await check(customer.getByText(description, { exact: true })).toBeVisible();

    stage = 'explicit shipment and leg lifecycle';
    await command(operator, 'Plan shipment', `/api/v1/shipments/${shipment.id}`, 'PATCH');
    await command(operator, 'Start shipment', `/api/v1/shipments/${shipment.id}`, 'PATCH');
    await operator.getByRole('button', { name: 'Leg 1', exact: true }).click();
    await dialog(operator, 'Leg 1');
    for (const label of ['Mark leg ready', 'Start leg', 'Complete leg'])
      await command(operator, label, `/api/v1/legs/${leg.id}/events`, 'POST');
    await operator
      .getByRole('dialog', { name: 'Leg 1', exact: true })
      .getByRole('button', { name: 'Close', exact: true })
      .click();
    await command(operator, 'Complete shipment', `/api/v1/shipments/${shipment.id}`, 'PATCH');
    await operator.reload();
    await check(
      operator.locator('.catalog-heading').getByText('Completed', { exact: true }),
    ).toBeVisible();
    await check(
      customer.locator('.catalog-heading').getByText('Completed', { exact: true }),
    ).toBeVisible();

    stage = 'logout and protected deep links';
    for (const page of [operator, customer, observer]) {
      await page
        .locator('.workspace-header')
        .getByRole('button', { name: 'Sign out', exact: true })
        .click();
      await check(page.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    }
    await check(adminPage.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    await operator.goto(`/shipments/${shipment.id}`);
    await check(operator.getByRole('button', { name: 'Sign in', exact: true })).toBeVisible();
    console.log(
      JSON.stringify({
        result: 'DEV company pilot passed',
        release,
        organizationId: identity.user.organizationId,
        foreignOrganizationId: foreignIdentity.user.organizationId,
        shipmentId: shipment.id,
      }),
    );
  }
} catch (error) {
  // Playwright action errors may quote form input. Report the stage, never those messages.
  console.error(`DEV smoke failed during ${stage} (${error.name}).`);
  process.exitCode = 1;
} finally {
  for (const context of [...contexts, ...apiContexts]) {
    if (createPilot) {
      const client = context.request || context;
      await client.post('/api/v1/auth/logout', { data: {} }).catch(() => {});
    }
  }
  await Promise.all(contexts.map((context) => context.close()));
  await Promise.all(apiContexts.map((context) => context.dispose()));
  await browser?.close();
}
