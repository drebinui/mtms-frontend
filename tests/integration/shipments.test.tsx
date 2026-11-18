import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Link } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/services/apiErrors';
import { privateQueryKey } from '../../src/queries/queryKeys';
import { shipmentPath } from '../../src/constants/routes';
import i18n from '../../src/shared/i18n/index';
import { catalogServices, catalogUser, location } from '../helpers/catalog';
import { renderShipments, shipment, shipmentsService } from '../helpers/shipments';

beforeEach(async () => {
  await i18n.changeLanguage('en');
});
async function selectLocation(label: string, index: number) {
  const input = screen.getByRole('combobox', { name: label });
  fireEvent.mouseDown(input);
  const root = within(input.closest('.reference-select')!);
  if (index > 20) {
    const pager = await root.findByRole('textbox', { name: 'Go to' });
    fireEvent.change(pager, { target: { value: String(Math.ceil(index / 20)) } });
    fireEvent.keyUp(pager, { key: 'Enter', keyCode: 13 });
  }
  await userEvent.setup().click(await root.findByText(new RegExp(`^Location ${index} ·`)));
}
async function fillDraft(reference = 'NEW-REF') {
  fireEvent.change(screen.getByLabelText('Reference number', { exact: true }), {
    target: { value: reference },
  });
  await selectLocation('Origin location', 1);
  await selectLocation('Destination location', 2);
}
describe('shipment screens', { timeout: 20000 }, () => {
  it('does not redirect a user who left the create screen while the write was pending', async () => {
    const service = shipmentsService();
    let resolve!: (value: ReturnType<typeof shipment>) => void;
    const pending = new Promise<ReturnType<typeof shipment>>((yes) => {
      resolve = yes;
    });
    vi.mocked(service.create).mockReturnValueOnce(pending);
    const { client } = await renderShipments({
      service,
      path: '/shipments/new',
      extra: <Link to="/shipments">Leave the form</Link>,
    });
    await fillDraft();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Create draft' }));
    await waitFor(() => expect(service.create).toHaveBeenCalledTimes(1));
    await userEvent.setup().click(screen.getByRole('link', { name: 'Leave the form' }));
    await screen.findByRole('heading', { name: 'Shipments' });
    await act(async () => {
      resolve({ ...shipment(99), referenceNumber: 'NEW-REF' });
      await pending;
    });
    await waitFor(() =>
      expect(
        client
          .getMutationCache()
          .getAll()
          .every((mutation) => mutation.state.status === 'success'),
      ).toBe(true),
    );
    expect(screen.getByRole('heading', { name: 'Shipments' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'NEW-REF' })).not.toBeInTheDocument();
  });
  it('shows loading and permits an explicit retry after a failed detail request', async () => {
    const service = shipmentsService();
    let resolve!: (value: ReturnType<typeof shipment>) => void;
    const pending = new Promise<ReturnType<typeof shipment>>((yes) => {
      resolve = yes;
    });
    vi.mocked(service.get).mockReturnValueOnce(pending);
    const { client, manager } = await renderShipments({
      service,
      path: shipmentPath(shipment().id),
    });
    expect(await screen.findByText(i18n.t('shipments:loading'))).toBeInTheDocument();
    await act(async () => {
      resolve(shipment());
      await pending;
    });
    await screen.findByRole('heading', { name: 'REF-1' });
    vi.mocked(service.get).mockRejectedValueOnce(new ApiError('SERVICE_UNAVAILABLE', 503));
    await act(async () => {
      await client.resetQueries({
        queryKey: privateQueryKey(manager.getGeneration(), catalogUser, 'detail', 'shipments', {
          id: shipment().id,
        }),
      });
    });
    await screen.findByText(i18n.t('errors.SERVICE_UNAVAILABLE'));
    expect(service.get).toHaveBeenCalledTimes(2);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    await screen.findByRole('heading', { name: 'REF-1' });
    expect(service.get).toHaveBeenCalledTimes(3);
  });
  it('does not fetch invalid URL filters or send an organization override for customers', async () => {
    const user = { ...catalogUser, role: 'customer' as const };
    const { service } = await renderShipments({
      user,
      path: '/shipments?pageSize=101&organizationId=33333333-3333-4333-8333-333333333333',
    });
    expect(await screen.findByText(i18n.t('catalog:invalidFilters'))).toBeInTheDocument();
    expect(service.list).not.toHaveBeenCalled();
    await userEvent.setup().click(screen.getAllByRole('button', { name: 'Reset' })[0]!);
    await screen.findByRole('link', { name: 'REF-1' });
    expect(vi.mocked(service.list).mock.calls[0]![0].organizationId).toBeUndefined();
    expect(screen.queryByRole('button', { name: 'Create shipment' })).not.toBeInTheDocument();
  });
  it('loads later pages and resets URL pagination when exact filters are applied', async () => {
    const { service } = await renderShipments({
      path: '/shipments?page=2&pageSize=20&status=DRAFT',
    });
    expect(await screen.findByRole('link', { name: 'REF-21' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Reference number (exact match)'), {
      target: { value: ' REF-2 ' },
    });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Apply filters' }));
    await waitFor(() =>
      expect(service.list).toHaveBeenLastCalledWith(
        expect.objectContaining({
          page: 1,
          pageSize: 20,
          status: 'DRAFT',
          referenceNumber: 'REF-2',
        }),
        expect.any(AbortSignal),
      ),
    );
    expect(screen.getByTestId('url')).toHaveTextContent('referenceNumber=REF-2');
    expect(screen.queryByRole('link', { name: 'REF-21' })).not.toBeInTheDocument();
  });
  it('creates a draft using a later-page location and restores it with a fresh query cache', async () => {
    const { service, unmount } = await renderShipments({ path: '/shipments/new' });
    fireEvent.change(screen.getByLabelText('Reference number', { exact: true }), {
      target: { value: ' NEW-REF ' },
    });
    await selectLocation('Origin location', 101);
    await selectLocation('Destination location', 2);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Create draft' }));
    expect(await screen.findByRole('heading', { name: 'NEW-REF' })).toBeInTheDocument();
    expect(screen.getByText('Location 101')).toBeInTheDocument();
    expect(service.create).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        referenceNumber: 'NEW-REF',
        originLocationId: location(101).id,
        destinationLocationId: location(2).id,
      }),
    );
    const input = vi.mocked(service.create).mock.calls[0]![0];
    expect(input.organizationId).toBeUndefined();
    expect(input).not.toHaveProperty('status');
    unmount();
    await renderShipments({ service, path: shipmentPath(shipment(99).id) });
    expect(await screen.findByRole('heading', { name: 'NEW-REF' })).toBeInTheDocument();
    expect(service.get).toHaveBeenCalledWith(shipment(99).id, expect.any(AbortSignal));
  });
  it('preserves a failed creation draft without automatically retrying the write', async () => {
    const service = shipmentsService();
    vi.mocked(service.create).mockRejectedValue(new ApiError('NETWORK_ERROR'));
    await renderShipments({ service, path: '/shipments/new' });
    await fillDraft();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Create draft' }));
    expect(await screen.findByText(i18n.t('errors.NETWORK_ERROR'))).toBeInTheDocument();
    expect(screen.getByLabelText('Reference number', { exact: true })).toHaveValue('NEW-REF');
    expect(service.create).toHaveBeenCalledTimes(1);
  });
  it('canonicalizes an uppercase detail ID and sends a minimal patch when clearing description', async () => {
    const record = { ...shipment(), id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' };
    const service = shipmentsService();
    vi.mocked(service.get).mockResolvedValue(record);
    vi.mocked(service.update).mockResolvedValue({
      ...record,
      referenceNumber: 'RENAMED',
      description: null,
    });
    await renderShipments({ service, path: shipmentPath(record.id.toUpperCase()) });
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Edit metadata' }));
    const modal = within(screen.getByRole('dialog'));
    fireEvent.change(modal.getByLabelText('Reference number', { exact: true }), {
      target: { value: ' RENAMED ' },
    });
    fireEvent.change(modal.getByLabelText('Description'), { target: { value: '' } });
    await userEvent.setup().click(modal.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Shipment updated.');
    expect(service.get).toHaveBeenCalledWith(record.id, expect.any(AbortSignal));
    expect(service.update).toHaveBeenCalledExactlyOnceWith(record.id, {
      referenceNumber: 'RENAMED',
      description: null,
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'RENAMED' })).toBeInTheDocument();
  });
  it('keeps dirty values on a remote update and does not overwrite unedited fields', async () => {
    const { service, client, manager } = await renderShipments({
      path: shipmentPath(shipment().id),
    });
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Edit metadata' }));
    const modal = within(screen.getByRole('dialog'));
    fireEvent.change(modal.getByLabelText('Description'), { target: { value: 'My draft' } });
    const remote = {
      ...shipment(),
      referenceNumber: 'REMOTE-REF',
      description: 'Remote description',
      updatedAt: '2026-02-01T00:00:00Z',
    };
    act(() => {
      client.setQueryData(
        privateQueryKey(manager.getGeneration(), catalogUser, 'detail', 'shipments', {
          id: shipment().id,
        }),
        remote,
      );
    });
    expect(await modal.findByText(i18n.t('shipments:remoteChanged'))).toBeInTheDocument();
    expect(modal.getByLabelText('Description')).toHaveValue('My draft');
    expect(modal.getByLabelText('Reference number', { exact: true })).toHaveValue('REF-1');
    vi.mocked(service.update).mockResolvedValue({ ...remote, description: 'My draft' });
    await userEvent.setup().click(modal.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Shipment updated.');
    expect(service.update).toHaveBeenCalledExactlyOnceWith(shipment().id, {
      description: 'My draft',
    });
    expect(screen.getByRole('heading', { name: 'REMOTE-REF' })).toBeInTheDocument();
  });
  it('keeps unchanged edits local and preserves values after a business-rule rejection', async () => {
    const { service } = await renderShipments({ path: shipmentPath(shipment().id) });
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Edit metadata' }));
    const modal = within(screen.getByRole('dialog'));
    await userEvent.setup().click(modal.getByRole('button', { name: 'Save changes' }));
    expect(await modal.findByText(i18n.t('shipments:noChanges'))).toBeInTheDocument();
    expect(service.update).not.toHaveBeenCalled();
    vi.mocked(service.update).mockRejectedValue(new ApiError('BUSINESS_RULE_VIOLATION', 422));
    fireEvent.change(modal.getByLabelText('Reference number', { exact: true }), {
      target: { value: 'REJECTED' },
    });
    await userEvent.setup().click(modal.getByRole('button', { name: 'Save changes' }));
    expect(await modal.findByText(i18n.t('shipments:routeRejected'))).toBeInTheDocument();
    expect(modal.getByLabelText('Reference number', { exact: true })).toHaveValue('REJECTED');
    expect(service.update).toHaveBeenCalledTimes(1);
  });
  it('renders customer details as read-only', async () => {
    const { service } = await renderShipments({
      user: { ...catalogUser, role: 'customer' },
      path: shipmentPath(shipment().id),
    });
    await screen.findByRole('heading', { name: 'REF-1' });
    expect(screen.queryByRole('button', { name: 'Edit metadata' })).not.toBeInTheDocument();
    expect(screen.getByText(i18n.t('shipments:readOnly'))).toBeInTheDocument();
    expect(service.update).not.toHaveBeenCalled();
  });
  it('blocks a customer create deep link', async () => {
    const { service } = await renderShipments({
      user: { ...catalogUser, role: 'customer' },
      path: '/shipments/new',
    });
    await screen.findByText(i18n.t('forbiddenTitle'));
    expect(screen.queryByRole('button', { name: 'Create draft' })).not.toBeInTheDocument();
    expect(service.create).not.toHaveBeenCalled();
  });
  it.each(['invalid-id', '77777777-7777-4777-8777-999999999999'])(
    'does not disclose details for an invalid or inaccessible ID %s',
    async (id) => {
      const { service, services } = await renderShipments({ path: shipmentPath(id) });
      await screen.findByText(i18n.t('shipments:unavailable'));
      expect(screen.queryByText('Original description')).not.toBeInTheDocument();
      expect(services.locations.list).not.toHaveBeenCalled();
      if (id === 'invalid-id') expect(service.get).not.toHaveBeenCalled();
    },
  );
  it('resets endpoints but preserves other draft fields when a global owner changes', async () => {
    const catalogs = catalogServices();
    const { service } = await renderShipments({
      user: { ...catalogUser, role: 'super_admin' },
      path: '/shipments/new',
      catalogs,
    });
    await fillDraft();
    fireEvent.change(screen.getByLabelText('Owner organization ID'), {
      target: { value: '33333333-3333-4333-8333-333333333333' },
    });
    expect(screen.getByLabelText('Reference number', { exact: true })).toHaveValue('NEW-REF');
    const origin = screen
      .getByRole('combobox', { name: 'Origin location' })
      .closest('.reference-select')!;
    expect(origin.querySelector('.ant-select-selection-item')).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Create draft' }));
    expect(service.create).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(catalogs.locations.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ organizationId: '33333333-3333-4333-8333-333333333333' }),
        expect.any(AbortSignal),
      ),
    );
  });
});
