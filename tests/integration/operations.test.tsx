import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/services/apiErrors';
import { privateQueryKey } from '../../src/queries/queryKeys';
import i18n from '../../src/shared/i18n/index';
import { catalogUser, location } from '../helpers/catalog';
import { leg, legsService, event } from '../helpers/operations';
import { renderShipments, shipment, shipmentsService } from '../helpers/shipments';

beforeEach(async () => {
  await i18n.changeLanguage('en');
});
async function openLeg() {
  await userEvent.setup().click(await screen.findByRole('button', { name: 'Leg 1' }));
  return screen.findByRole('dialog', { name: 'Leg 1' });
}
describe('shipment route, legs and lifecycle screens', { timeout: 20000 }, () => {
  it('uses the full route for completion even when the last pending leg is outside the visible page', async () => {
    const service = shipmentsService();
    vi.mocked(service.get).mockResolvedValue({ ...shipment(), status: 'IN_PROGRESS' });
    const records = Array.from({ length: 21 }, (_, index) => ({
      ...leg(index + 1),
      originLocationId: location(index ? 2 : 1).id,
      status: index < 20 ? ('COMPLETED' as const) : ('PENDING' as const),
    }));
    const legs = legsService(records);
    await renderShipments({ service, legs, path: `/shipments/${shipment().id}` });
    await screen.findByRole('button', { name: 'Leg 20' }, { timeout: 10000 });
    expect(screen.queryByRole('button', { name: 'Leg 21' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Complete shipment' })).toBeDisabled();
    expect(legs.route).toHaveBeenCalledWith(shipment().id, expect.any(AbortSignal));
    expect(service.transition).not.toHaveBeenCalled();
  });
  it('keeps leg and event pagination/filter URL scopes independent and rejects invalid filters', async () => {
    const legs = legsService([leg()]);
    const service = shipmentsService();
    await renderShipments({
      service,
      legs,
      path: `/shipments/${shipment().id}?legs.pageSize=101&events.page=2&leg=${leg().id}`,
    });
    await screen.findByRole('dialog', { name: 'Leg 1' });
    expect(legs.list).not.toHaveBeenCalled();
    expect(service.events).toHaveBeenCalledWith(
      shipment().id,
      { page: 2, pageSize: 20 },
      expect.any(AbortSignal),
    );
    const form = document.querySelector<HTMLElement>('#legs-filters')!;
    await userEvent.setup().click(within(form).getByRole('button', { name: 'Reset' }));
    await waitFor(() => expect(legs.list).toHaveBeenCalled());
    expect(screen.getByTestId('url').textContent).toContain('events.page=2');
    expect(screen.getByTestId('url').textContent).toContain(`leg=${leg().id}`);
  });
  it('does not expose a foreign parent leg even to a global operator', async () => {
    const legs = legsService();
    vi.mocked(legs.get).mockResolvedValue({ ...leg(), shipmentId: shipment(2).id });
    await renderShipments({
      legs,
      user: { ...catalogUser, role: 'super_admin' },
      path: `/shipments/${shipment().id}?leg=${leg().id}`,
    });
    await screen.findByText('This leg does not belong to this shipment or is unavailable.');
    expect(screen.queryByRole('button', { name: 'Edit leg' })).not.toBeInTheDocument();
    expect(screen.queryByText(leg().id, { exact: true })).not.toBeInTheDocument();
  });
  it.each(['customer', 'closed'] as const)(
    'keeps %s legs and lifecycle read-only',
    async (kind) => {
      const service = shipmentsService();
      if (kind === 'closed')
        vi.mocked(service.get).mockResolvedValue({ ...shipment(), status: 'COMPLETED' });
      await renderShipments({
        service,
        legs: legsService([leg()]),
        user: { ...catalogUser, role: kind === 'customer' ? 'customer' : 'dispatcher' },
        path: `/shipments/${shipment().id}`,
      });
      const drawer = await openLeg();
      expect(screen.queryByRole('button', { name: 'Add leg' })).not.toBeInTheDocument();
      expect(within(drawer).queryByRole('button', { name: 'Edit leg' })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Cancel shipment' })).not.toBeInTheDocument();
      expect(within(drawer).getByRole('button', { name: 'Show leg history' })).toBeVisible();
    },
  );
  it('preserves failed edit input, suppresses duplicate submissions and sends a minimal metadata patch', async () => {
    const legs = legsService([leg()]);
    let reject!: (error: unknown) => void;
    vi.mocked(legs.update).mockReturnValueOnce(
      new Promise((_resolve, no) => {
        reject = no;
      }),
    );
    await renderShipments({ legs, path: `/shipments/${shipment().id}` });
    await userEvent
      .setup()
      .click(within(await openLeg()).getByRole('button', { name: 'Edit leg' }));
    const modal = (
      await screen.findByText('Edit leg', { selector: '.ant-modal-title' })
    ).closest<HTMLElement>('[role=dialog]')!;
    fireEvent.change(within(modal).getByLabelText('Sequence number'), { target: { value: '9' } });
    const save = within(modal).getByRole('button', { name: 'Save changes' });
    fireEvent.click(save);
    fireEvent.click(save);
    await waitFor(() => expect(legs.update).toHaveBeenCalledTimes(1));
    expect(legs.update).toHaveBeenCalledWith(leg().id, { sequence: 9 });
    await act(async () => {
      reject(new ApiError('CONFLICT', 409));
    });
    await within(modal).findByText(
      'This sequence number is already in use. Refresh the route and choose another.',
    );
    expect(within(modal).getByLabelText('Sequence number')).toHaveValue('9');
    await userEvent.setup().click(save);
    await screen.findByText('Leg saved.');
    expect(legs.update).toHaveBeenCalledTimes(2);
    await waitFor(() =>
      expect(
        screen.queryByText('Edit leg', { selector: '.ant-modal-title' }),
      ).not.toBeInTheDocument(),
    );
    expect(await screen.findByRole('dialog', { name: 'Leg 9' })).toBeVisible();
  });
  it('preserves a failed status comment and issues only the explicit event command', async () => {
    const legs = legsService([leg()]);
    vi.mocked(legs.command).mockRejectedValueOnce(new ApiError('BUSINESS_RULE_VIOLATION', 422));
    const service = shipmentsService();
    await renderShipments({ legs, service, path: `/shipments/${shipment().id}` });
    await userEvent
      .setup()
      .click(within(await openLeg()).getByRole('button', { name: 'Mark leg ready' }));
    const modal = (
      await screen.findByText('Mark leg ready', { selector: '.ant-modal-title' })
    ).closest<HTMLElement>('[role=dialog]')!;
    fireEvent.change(within(modal).getByLabelText('Comment (optional)'), {
      target: { value: ' Checked cargo ' },
    });
    await userEvent.setup().click(within(modal).getByRole('button', { name: 'Confirm action' }));
    await within(modal).findByText(i18n.t('operations:ruleRejected'));
    expect(within(modal).getByLabelText('Comment (optional)')).toHaveValue(' Checked cargo ');
    expect(legs.command).toHaveBeenCalledWith(leg().id, {
      eventType: 'LEG_STATUS_CHANGED',
      metadata: { status: 'READY' },
      description: 'Checked cargo',
    });
    expect(legs.update).not.toHaveBeenCalled();
    expect(service.transition).not.toHaveBeenCalled();
    await userEvent.setup().click(within(modal).getByRole('button', { name: 'Confirm action' }));
    await screen.findByText('Action completed.');
    await screen.findByRole('button', { name: 'Start leg' });
    expect(legs.route).toHaveBeenCalledTimes(2);
    expect(service.events).toHaveBeenCalledTimes(2);
  });
  it('requires cancellation confirmation and never advances a shipment from a completed leg', async () => {
    const legs = legsService([{ ...leg(), status: 'COMPLETED' }]);
    const service = shipmentsService();
    await renderShipments({ legs, service, path: `/shipments/${shipment().id}` });
    await userEvent.setup().click(await screen.findByRole('button', { name: 'Cancel shipment' }));
    const modal = await screen.findByRole('dialog', { name: 'Cancel shipment' });
    expect(service.transition).not.toHaveBeenCalled();
    await userEvent
      .setup()
      .click(within(modal).getByRole('button', { name: 'Confirm cancellation' }));
    await screen.findByText('Action completed.');
    expect(service.transition).toHaveBeenCalledExactlyOnceWith(shipment().id, 'CANCELLED');
    expect(legs.command).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: 'Add leg' })).not.toBeInTheDocument();
  });
  it('does not repopulate private operation caches after the session generation changes', async () => {
    const legs = legsService([leg()]);
    let resolve!: (value: ReturnType<typeof event>) => void;
    vi.mocked(legs.command).mockReturnValueOnce(
      new Promise((yes) => {
        resolve = yes;
      }),
    );
    const { client, manager } = await renderShipments({
      legs,
      path: `/shipments/${shipment().id}`,
    });
    await userEvent
      .setup()
      .click(within(await openLeg()).getByRole('button', { name: 'Mark leg ready' }));
    const modal = (
      await screen.findByText('Mark leg ready', { selector: '.ant-modal-title' })
    ).closest<HTMLElement>('[role=dialog]')!;
    await userEvent.setup().click(within(modal).getByRole('button', { name: 'Confirm action' }));
    await waitFor(() => expect(legs.command).toHaveBeenCalledTimes(1));
    const old = manager.getGeneration();
    await act(async () => {
      await manager.logout();
      resolve(event());
    });
    await waitFor(() =>
      expect(
        client
          .getMutationCache()
          .getAll()
          .every((entry) => entry.state.status !== 'pending'),
      ).toBe(true),
    );
    expect(
      client.getQueryData(privateQueryKey(old, catalogUser, 'detail', 'legs', { id: leg().id })),
    ).toBeUndefined();
  });
});
