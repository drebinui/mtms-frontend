import { expect, test, type Page } from '@playwright/test';
import en from '../../src/shared/i18n/locales/en/index';
import de from '../../src/shared/i18n/locales/de/index';
import es from '../../src/shared/i18n/locales/es/index';
import ru from '../../src/shared/i18n/locales/ru/index';
import { fixtureAccounts, fixtureOrganizations, fixturePassword } from './fixtures';

const signupEmail = 'new-company@frontend-e2e.test';
const signupPassword = '  Newly registered password  ';

async function login(page: Page, email: string, password = fixturePassword, expectedStatus = 200) {
  await page.goto('/login');
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  const signingIn = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === '/api/v1/auth/login' &&
      response.request().method() === 'POST',
  );
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  expect((await signingIn).status()).toBe(expectedStatus);
}

async function signup(page: Page, email = signupEmail) {
  await page.goto('/signup');
  await page.getByLabel('Company name', { exact: true }).fill('New E2E Logistics');
  await page.getByLabel('First name', { exact: true }).fill('New');
  await page.getByLabel('Last name', { exact: true }).fill('Administrator');
  await page.getByLabel('Email address', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(signupPassword);
  await page.getByRole('button', { name: 'Create workspace', exact: true }).click();
}

test.describe('real isolated backend sessions', () => {
  const transportEvents: Array<{ path: string; status?: number; failure?: string }> = [];
  test.beforeEach(async ({ context }) => {
    transportEvents.length = 0;
    context.on('response', (response) => {
      const path = new URL(response.url()).pathname;
      if (path.startsWith('/api/v1/auth/'))
        transportEvents.push({ path, status: response.status() });
    });
    context.on('requestfailed', (request) => {
      const path = new URL(request.url()).pathname;
      if (path.startsWith('/api/v1/auth/'))
        transportEvents.push({ path, failure: request.failure() ? 'transport-failed' : undefined });
    });
  });
  test.afterEach(async ({ context }, info) => {
    if (info.status === info.expectedStatus) return;
    const coordination = await Promise.all(
      context.pages().map(async (tab) => {
        try {
          return await tab.evaluate(() => {
            const value = JSON.parse(localStorage.getItem('mtms.session') ?? '{}') as Record<
              string,
              unknown
            >;
            return {
              epoch: typeof value.epoch === 'number' ? value.epoch : null,
              blocked: typeof value.blocked === 'boolean' ? value.blocked : null,
              inFlight: typeof value.inFlight === 'string',
            };
          });
        } catch {
          return 'unavailable';
        }
      }),
    );
    console.log('Safe auth diagnostics:', JSON.stringify({ transportEvents, coordination }));
  });
  // Keep the rate-limit scenario last within this file; the runner isolates each file.
  test.describe.configure({ mode: 'serial' });

  test('signup restores across simultaneous shared-cookie tabs and logout revokes access', async ({
    page,
    context,
    request,
  }) => {
    await signup(page);
    await expect(page.getByText(signupEmail, { exact: true })).toBeVisible();
    await page.screenshot({
      path: `test-results/qa-${test.info().project.name}-workspace-desktop.png`,
      fullPage: true,
    });
    await expect(page.getByText('Company administrator', { exact: true }).first()).toBeVisible();
    const cookie = (await context.cookies()).find((item) => item.name === 'refresh_token');
    // Assert individual safe attributes: a failed object assertion must not dump its value.
    expect(cookie !== undefined).toBe(true);
    expect(cookie?.httpOnly).toBe(true);
    expect(cookie?.sameSite).toBe('Strict');
    expect(cookie?.path).toBe('/api/v1/auth');
    expect(cookie?.secure).toBe(!!process.env.MTMS_E2E_CONTAINER_IMAGE);

    const refreshResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === '/api/v1/auth/refresh' && response.status() === 200,
    );
    await page.reload();
    const restored = await refreshResponse;
    const payload = (await restored.json()) as { data: { accessToken: string } };
    await expect(page.getByText(signupEmail, { exact: true })).toBeVisible();

    const refreshStatuses: number[] = [];
    context.on('response', (response) => {
      if (new URL(response.url()).pathname === '/api/v1/auth/refresh')
        refreshStatuses.push(response.status());
    });
    const second = await context.newPage();
    await second.goto('/');
    await expect(second.getByText(signupEmail, { exact: true })).toBeVisible();
    // Deliberately aborting an in-flight cookie request is a separate fail-closed case.
    // Begin each concurrent reload pair from a completed preceding rotation.
    for (let round = 0; round < 3; round += 1) {
      await expect
        .poll(() =>
          page.evaluate(() => {
            const metadata = JSON.parse(localStorage.getItem('mtms.session') ?? '{}') as {
              inFlight?: string;
            };
            return metadata.inFlight === undefined;
          }),
        )
        .toBe(true);
      await Promise.all([page.reload(), second.reload()]);
      await expect(page.getByText(signupEmail, { exact: true })).toBeVisible();
      await expect(second.getByText(signupEmail, { exact: true })).toBeVisible();
    }
    expect(refreshStatuses.length).toBeGreaterThanOrEqual(3);
    expect(refreshStatuses.every((status) => status === 200)).toBe(true);

    for (const tab of [page, second]) {
      const credentialKeys = await tab.evaluate(() => {
        const entries = [...Object.entries(localStorage), ...Object.entries(sessionStorage)];
        return entries
          .filter(
            ([key, value]) => /token|password/i.test(key) || /eyJ[A-Za-z0-9_-]+\./.test(value),
          )
          .map(([key]) => key);
      });
      expect(credentialKeys).toEqual([]);
    }
    const logoutResponse = page.waitForResponse(
      (response) => new URL(response.url()).pathname === '/api/v1/auth/logout',
    );
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    expect((await logoutResponse).status()).toBe(204);
    await expect(page.getByRole('heading', { name: 'Welcome back', exact: true })).toBeVisible();
    await expect(second.getByRole('heading', { name: 'Welcome back', exact: true })).toBeVisible();
    const oldAccess = await request.get('/api/v1/users/me', {
      headers: { Authorization: `Bearer ${payload.data.accessToken}` },
    });
    expect(oldAccess.status()).toBe(401);
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Welcome back', exact: true })).toBeVisible();
    expect((await context.cookies()).some((item) => item.name === 'refresh_token')).toBe(false);
  });

  test('four roles and account switches keep identity, organization and capabilities isolated', async ({
    page,
    context,
  }) => {
    const roleNames = {
      super_admin: 'Global administrator',
      admin: 'Company administrator',
      dispatcher: 'Dispatcher',
      customer: 'Customer',
    } as const;
    let otherTab: Page | undefined;
    for (const account of fixtureAccounts) {
      await login(page, account.email);
      await expect(page.getByText(account.email, { exact: true })).toBeVisible();
      await expect(page.getByText(roleNames[account.role], { exact: true }).first()).toBeVisible();
      await expect(
        page.getByText(fixtureOrganizations[account.organization], { exact: true }),
      ).toBeVisible();
      if (account.role === 'admin') {
        otherTab = await context.newPage();
        await otherTab.goto('/');
        await expect(otherTab.getByText(account.email, { exact: true })).toBeVisible();
      }
      if (account.role === 'customer') {
        await expect(page.getByText('Read-only access', { exact: true })).toBeVisible();
        await expect(page.getByText('User administration', { exact: true })).toHaveCount(0);
        await expect(page.getByText('Cross-organization access', { exact: true })).toHaveCount(0);
        await expect(page.getByText(fixtureOrganizations.north, { exact: true })).toHaveCount(0);
        if (otherTab) {
          await expect(otherTab.getByText(account.email, { exact: true })).toBeVisible();
          await expect(otherTab.getByText(fixtureOrganizations.north, { exact: true })).toHaveCount(
            0,
          );
          await expect(otherTab.getByText('admin@frontend-e2e.test', { exact: true })).toHaveCount(
            0,
          );
        }
      }
      await page.getByRole('button', { name: 'Sign out', exact: true }).click();
      await expect(page.getByRole('heading', { name: 'Welcome back', exact: true })).toBeVisible();
      if (otherTab)
        await expect(
          otherTab.getByRole('heading', { name: 'Welcome back', exact: true }),
        ).toBeVisible();
    }
  });

  test('four languages, keyboard form controls and narrow layouts work in the browser', async ({
    page,
  }) => {
    await page.goto('/login');
    await expect(
      page.getByRole('heading', { name: en.auth.login.title, exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: `test-results/qa-${test.info().project.name}-login-desktop.png`,
      fullPage: true,
    });
    const choices = [
      { code: 'de', name: 'Deutsch', text: de },
      { code: 'es', name: 'Español', text: es },
      { code: 'ru', name: 'Русский', text: ru },
      { code: 'en', name: 'English', text: en },
    ];
    for (const choice of choices) {
      await page.locator('.auth-toolbar .ant-select-selector').click();
      await page.locator('.ant-select-dropdown').getByText(choice.name, { exact: true }).click();
      await expect(page.locator('html')).toHaveAttribute('lang', choice.code);
      await expect(
        page.getByRole('heading', { name: choice.text.auth.login.title, exact: true }),
      ).toBeVisible();
      await page.reload();
      await expect(
        page.getByRole('heading', { name: choice.text.auth.login.title, exact: true }),
      ).toBeVisible();
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByLabel('Email address', { exact: true }).focus();
    await page.keyboard.press('Tab');
    await expect(page.getByLabel('Password', { exact: true })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('button', { name: 'Show password', exact: true })).toBeFocused();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true);
    await page.screenshot({
      path: `test-results/qa-${test.info().project.name}-login-mobile.png`,
      fullPage: true,
    });
    await page.goto('/missing-page');
    await expect(page.getByText(en.common.notFoundTitle, { exact: true })).toBeVisible();
    await page.goto('/forbidden');
    await expect(
      page.getByRole('heading', { name: en.auth.login.title, exact: true }),
    ).toBeVisible();
  });

  test('closing the refresh owner blocks unsafe rotation in another tab and after reload', async ({
    page,
    context,
  }) => {
    const email = 'interrupted-company@frontend-e2e.test';
    await signup(page, email);
    await expect(page.getByText(email, { exact: true })).toBeVisible();
    let requestHeld!: () => void;
    let release!: () => void;
    const held = new Promise<void>((resolve) => {
      requestHeld = resolve;
    });
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route('**/api/v1/auth/refresh', async (route) => {
      requestHeld();
      await gate;
      await route.abort().catch(() => undefined);
    });
    const reload = page.reload().catch(() => null);
    await held;
    await page.close();
    release();
    await reload;
    let unsafeRefreshes = 0;
    const survivor = await context.newPage();
    survivor.on('request', (request) => {
      if (new URL(request.url()).pathname === '/api/v1/auth/refresh') unsafeRefreshes++;
    });
    await survivor.goto('/');
    await expect(survivor.getByText(en.common.uncertainDescription, { exact: true })).toBeVisible();
    await expect(survivor.getByLabel('Email address', { exact: true })).toBeDisabled();
    await survivor.reload();
    await expect(survivor.getByText(en.common.uncertainDescription, { exact: true })).toBeVisible();
    expect(unsafeRefreshes).toBe(0);
  });

  test('real conflicts, invalid credentials and rate limits remain distinct', async ({
    page,
    request,
  }) => {
    const conflictEmail = 'conflicting-company@frontend-e2e.test';
    const created = await request.post('/api/v1/auth/signup', {
      data: {
        organizationName: 'Conflict E2E',
        firstName: 'Synthetic',
        lastName: 'Administrator',
        email: conflictEmail,
        password: fixturePassword,
      },
    });
    expect(created.status()).toBe(201);
    await signup(page, conflictEmail);
    await expect(
      page.getByText('An account with this email address already exists.', { exact: true }),
    ).toBeVisible();
    await login(page, 'unknown@frontend-e2e.test', 'wrong password', 401);
    await expect(
      page.getByText('The email address or password is incorrect.', { exact: true }),
    ).toBeVisible();
    expect(await page.getByLabel('Email address', { exact: true }).inputValue()).toBe(
      'unknown@frontend-e2e.test',
    );
    let stableLimitWindow = false;
    for (let round = 0; round < 2; round += 1) {
      // A burst spans at most two minute windows, avoiding a test tied to a reset boundary.
      const responses = await Promise.all(
        Array.from({ length: 22 }, () =>
          request.post('/api/v1/auth/login', {
            data: { email: 'unknown@frontend-e2e.test', password: 'wrong password' },
          }),
        ),
      );
      for (const response of responses) expect([401, 429]).toContain(response.status());
      const limited = responses.filter((response) => response.status() === 429);
      expect(limited.length).toBeGreaterThan(0);
      const retryAfter = Math.max(
        ...limited.map((response) => Number(response.headers()['retry-after'])),
      );
      expect(retryAfter).toBeGreaterThan(0);
      if (retryAfter > 5) {
        stableLimitWindow = true;
        break;
      }
      // Respect a nearly expired server window before checking the visible 429 feedback.
      await new Promise((resolve) => setTimeout(resolve, (retryAfter + 1) * 1000));
    }
    expect(stableLimitWindow).toBe(true);
    await page.getByRole('button', { name: 'Sign in', exact: true }).click();
    await expect(
      page.getByText('Too many attempts. Please wait before trying again.', { exact: true }),
    ).toBeVisible();
    await expect(page.getByText(/Please try again in \d+ seconds\./)).toBeVisible();
  });
});
