import { useEffect } from 'react';
import { useCreateUser } from '../../src/queries/userQueries';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import i18n from '../../src/shared/i18n/index';
import { ApiError } from '../../src/services/apiErrors';
import { privateResourceKey } from '../../src/queries/queryKeys';
import { admin, managedUser, otherOrganization, renderUsers, usersService } from '../helpers/users';
function CaptureCreation({ capture }: { capture: (fn: ReturnType<typeof useCreateUser>) => void }) {
  const create = useCreateUser();
  useEffect(() => {
    capture(create);
  }, [capture, create]);
  return null;
}
beforeEach(async () => {
  await i18n.changeLanguage('en');
});
async function createForm() {
  await userEvent.setup().click(await screen.findByRole('button', { name: 'Create user' }));
  return screen.findByRole('dialog', { name: 'Create user' });
}
async function fill(
  dialog: HTMLElement,
  role = 'Dispatcher',
  password = ' transient-user-secret ',
) {
  const root = within(dialog);
  fireEvent.change(root.getByLabelText('First name'), { target: { value: ' New ' } });
  fireEvent.change(root.getByLabelText('Last name'), { target: { value: ' User ' } });
  fireEvent.change(root.getByLabelText('Email address'), { target: { value: 'new@example.test' } });
  fireEvent.change(root.getByLabelText('Password'), { target: { value: password } });
  fireEvent.mouseDown(root.getByRole('combobox', { name: 'Role' }));
  await userEvent
    .setup()
    .click(await root.findByText(role, { selector: '.ant-select-item-option-content' }));
}
describe('users administration screens', { timeout: 20000 }, () => {
  it.each(['dispatcher', 'customer'] as const)(
    'rejects a %s deep link without fetching users',
    async (role) => {
      const { service } = await renderUsers({ user: { ...admin, role } });
      await screen.findByText('This area is not available to your account');
      expect(service.list).not.toHaveBeenCalled();
      expect(service.create).not.toHaveBeenCalled();
    },
  );
  it('loads later pages in own scope, ignores foreign URL overrides and applies exact normalized email filters', async () => {
    const { service } = await renderUsers({
      path: `/users?page=2&organizationId=${otherOrganization}`,
    });
    await screen.findByText('person21@example.test');
    expect(service.list).toHaveBeenCalledWith({ page: 2, pageSize: 20 }, expect.any(AbortSignal));
    expect(screen.getByText('Your organization')).toBeVisible();
    expect(screen.queryByText('person200@example.test')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Email address (exact match)'), {
      target: { value: ' PERSON21@EXAMPLE.TEST ' },
    });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Apply filters' }));
    await waitFor(() =>
      expect(service.list).toHaveBeenLastCalledWith(
        { page: 1, pageSize: 20, email: 'person21@example.test' },
        expect.any(AbortSignal),
      ),
    );
    expect(screen.getByTestId('url').textContent).toContain('email=person21');
    expect(screen.getByTestId('url').textContent).not.toContain('organizationId');
  });
  it('blocks invalid URL filters until reset', async () => {
    const { service } = await renderUsers({ path: '/users?pageSize=101' });
    await screen.findByText(i18n.t('catalog:invalidFilters'));
    expect(service.list).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Create user' })).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getAllByRole('button', { name: 'Reset' })[0]!);
    await screen.findByText('person1@example.test');
    expect(service.list).toHaveBeenCalledTimes(1);
  });
  it('keeps all-organizations reading separate from required global creation ownership', async () => {
    const user = { ...admin, role: 'super_admin' as const };
    const { service } = await renderUsers({ user });
    await screen.findByText('All organizations');
    const dialog = await createForm();
    await fill(dialog, 'Global administrator');
    expect(within(dialog).getByLabelText('Owner organization ID')).toHaveValue('');
    await userEvent.setup().click(within(dialog).getByRole('button', { name: 'Create account' }));
    await within(dialog).findByText(i18n.t('validation:uuid'));
    expect(service.create).not.toHaveBeenCalled();
    fireEvent.change(within(dialog).getByLabelText('Owner organization ID'), {
      target: { value: otherOrganization },
    });
    await userEvent.setup().click(within(dialog).getByRole('button', { name: 'Create account' }));
    await screen.findByText('User new@example.test created.');
    expect(service.create).toHaveBeenCalledWith(
      expect.objectContaining({ organizationId: otherOrganization, role: 'super_admin' }),
    );
  });
  it('prefills global creation only from a selected organization', async () => {
    await renderUsers({
      user: { ...admin, role: 'super_admin' },
      path: '/users?organizationId=' + otherOrganization,
    });
    await screen.findByText('person200@example.test');
    const dialog = await createForm();
    expect(within(dialog).getByLabelText('Owner organization ID')).toHaveValue(otherOrganization);
  });
  it('preserves rejected input, excludes global roles and sends no company organization override or query password', async () => {
    const service = usersService();
    vi.mocked(service.create).mockRejectedValueOnce(new ApiError('CONFLICT', 409));
    const { client } = await renderUsers({ service });
    const dialog = await createForm();
    await fill(dialog);
    expect(within(dialog).queryByLabelText('Owner organization ID')).not.toBeInTheDocument();
    fireEvent.mouseDown(within(dialog).getByRole('combobox', { name: 'Role' }));
    expect(
      within(dialog).queryByText('Global administrator', {
        selector: '.ant-select-item-option-content',
      }),
    ).not.toBeInTheDocument();
    fireEvent.keyDown(within(dialog).getByRole('combobox', { name: 'Role' }), { key: 'Escape' });
    const submit = within(dialog).getByRole('button', { name: 'Create account' });
    await userEvent.setup().click(submit);
    await within(dialog).findByText('This email address is already in use.');
    expect(within(dialog).getByLabelText('Password')).toHaveValue(' transient-user-secret ');
    expect(service.create).toHaveBeenCalledWith({
      firstName: 'New',
      lastName: 'User',
      email: 'new@example.test',
      password: ' transient-user-secret ',
      role: 'dispatcher',
    });
    expect(client.getMutationCache().getAll()).toHaveLength(0);
    await userEvent.setup().click(submit);
    await screen.findByText('User new@example.test created.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      JSON.stringify(
        client
          .getQueryCache()
          .getAll()
          .map((query) => query.state),
      ),
    ).not.toContain('transient-user-secret');
    expect(service.create).toHaveBeenCalledTimes(2);
  });
  it('prevents duplicate creation and does not resurrect protected results after logout', async () => {
    const service = usersService();
    let resolve!: (value: ReturnType<typeof managedUser>) => void;
    vi.mocked(service.create).mockReturnValueOnce(
      new Promise((yes) => {
        resolve = yes;
      }),
    );
    const { manager, client } = await renderUsers({ service });
    const dialog = await createForm();
    await fill(dialog);
    const button = within(dialog).getByRole('button', { name: 'Create account' });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(service.create).toHaveBeenCalledTimes(1));
    expect(within(dialog).getByRole('button', { name: 'Cancel' })).toBeDisabled();
    await act(async () => {
      await manager.logout();
      resolve(managedUser(300));
    });
    await waitFor(() =>
      expect(
        client
          .getQueryCache()
          .getAll()
          .filter((query) => query.queryKey[0] === 'private'),
      ).toHaveLength(0),
    );
    expect(screen.queryByText('User new@example.test created.')).not.toBeInTheDocument();
  });
  it('rejects an old creation callback after signing in again, even as the same account', async () => {
    let captured: ReturnType<typeof useCreateUser> | undefined;
    const { manager, service } = await renderUsers({
      extra: (
        <CaptureCreation
          capture={(fn) => {
            captured ??= fn;
          }}
        />
      ),
    });
    await screen.findByText('person1@example.test');
    await act(async () => {
      await manager.login({ email: admin.email, password: 'synthetic password' });
    });
    await expect(
      captured!({
        email: 'old-draft@example.test',
        firstName: 'Old',
        lastName: 'Draft',
        password: 'transient-old-draft',
        role: 'customer',
      }),
    ).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
    expect(service.create).not.toHaveBeenCalled();
  });
  it('hides cached directory data and creation after a definitive forbidden response', async () => {
    const service = usersService();
    const { client, manager } = await renderUsers({ service });
    await screen.findByText('person1@example.test');
    vi.mocked(service.list).mockRejectedValue(new ApiError('FORBIDDEN', 403));
    await act(async () => {
      await client.invalidateQueries({
        queryKey: privateResourceKey(manager.getGeneration(), admin, 'users'),
      });
    });
    await screen.findByText(i18n.t('errors.FORBIDDEN'));
    expect(screen.queryByText('person1@example.test')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create user' })).not.toBeInTheDocument();
  });
});
describe('read-only profile', { timeout: 15000 }, () => {
  it.each(['super_admin', 'admin', 'dispatcher', 'customer'] as const)(
    'shows %s current identity without directory requests',
    async (role) => {
      const { service, client } = await renderUsers({ user: { ...admin, role }, path: '/profile' });
      await screen.findByRole('heading', { name: 'My profile' });
      expect(screen.getByText(admin.email)).toBeVisible();
      expect(screen.getByText(admin.id)).toBeVisible();
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
      expect(service.list).not.toHaveBeenCalled();
      expect(client.getQueryCache().getAll()).toHaveLength(0);
    },
  );
  it('uses existing logout and clears protected cache', async () => {
    const { client, manager } = await renderUsers({ path: '/profile' });
    client.setQueryData(['private', 'test'], { value: 'protected' });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(manager.getSnapshot().status).toBe('anonymous'));
    expect(client.getQueryCache().getAll()).toHaveLength(0);
    expect(screen.queryByText(admin.email)).not.toBeInTheDocument();
  });
});
