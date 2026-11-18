import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import LocationsContainer from '../../src/containers/catalog/LocationsContainer';
import CarriersContainer from '../../src/containers/catalog/CarriersContainer';
import { ApiError } from '../../src/services/apiErrors';
import i18n from '../../src/shared/i18n/index';
import { catalogServices, catalogUser, renderCatalog } from '../helpers/catalog';

beforeEach(async () => {
  await i18n.changeLanguage('en');
});
describe('reference catalogs', { timeout: 15000 }, () => {
  it('reads records beyond the first hundred and keeps pagination and normalized filters in the URL', async () => {
    const { services } = await renderCatalog(<LocationsContainer />, {
      path: '/locations?page=6&pageSize=20&city=Berlin',
    });
    expect(await screen.findByText('Location 101')).toBeInTheDocument();
    expect(services.locations.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 6, pageSize: 20, city: 'Berlin' }),
      expect.any(AbortSignal),
    );
    fireEvent.change(screen.getByLabelText('Country code'), { target: { value: 'de' } });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Apply filters' }));
    await waitFor(() =>
      expect(services.locations.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 1, countryCode: 'DE', city: 'Berlin' }),
        expect.any(AbortSignal),
      ),
    );
    expect(screen.getByTestId('url')).toHaveTextContent('page=1');
    expect(screen.getByTestId('url')).toHaveTextContent('countryCode=DE');
    expect(screen.getByTestId('url')).not.toHaveTextContent('page=6');
  });

  it('keeps the location draft after a conflict, normalizes the payload and refreshes the list on success', async () => {
    const services = catalogServices();
    vi.mocked(services.locations.create).mockRejectedValueOnce(new ApiError('CONFLICT', 409));
    await renderCatalog(<LocationsContainer />, { services });
    await screen.findByText('Location 1');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Create location' }));
    const modal = within(screen.getByRole('dialog'));
    fireEvent.change(modal.getByLabelText('Name'), { target: { value: ' Berlin airport ' } });
    fireEvent.mouseDown(modal.getByLabelText('Type'));
    await userEvent
      .setup()
      .click(screen.getByText('Airport', { selector: '.ant-select-item-option-content' }));
    fireEvent.change(modal.getByLabelText('Country code'), { target: { value: 'de' } });
    fireEvent.change(modal.getByLabelText('IATA code'), { target: { value: 'ber' } });
    fireEvent.change(modal.getByLabelText('Latitude'), { target: { value: '52' } });
    fireEvent.change(modal.getByLabelText('Longitude'), { target: { value: '13' } });
    await userEvent.setup().click(modal.getByRole('button', { name: 'Create' }));
    expect(await modal.findByText(i18n.t('catalog:iataConflict'))).toBeInTheDocument();
    expect(modal.getByLabelText('Name')).toHaveValue(' Berlin airport ');
    expect(services.locations.create).toHaveBeenCalledTimes(1);
    expect(services.locations.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'Berlin airport',
        type: 'AIRPORT',
        countryCode: 'DE',
        iataCode: 'BER',
        latitude: 52,
        longitude: 13,
      }),
    );
    expect(vi.mocked(services.locations.create).mock.calls[0]![0].organizationId).toBeUndefined();
    await userEvent.setup().click(modal.getByRole('button', { name: 'Create' }));
    await screen.findByText('Location created.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(services.locations.list).toHaveBeenCalledTimes(2);
  });

  it('shows read-only catalogs to customers and omits organization selection from their requests', async () => {
    const { services } = await renderCatalog(<CarriersContainer />, {
      user: { ...catalogUser, role: 'customer' },
      path: '/carriers?organizationId=33333333-3333-4333-8333-333333333333',
    });
    expect(await screen.findByText('Carrier 1')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Create carrier' })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Organization ID (optional)')).not.toBeInTheDocument();
    expect(vi.mocked(services.carriers.list).mock.calls[0]![0].organizationId).toBeUndefined();
    expect(services.carriers.create).not.toHaveBeenCalled();
  });

  it('requires an explicit owner for global creation and invalidates cached lists across scopes', async () => {
    const { services } = await renderCatalog(<CarriersContainer />, {
      user: { ...catalogUser, role: 'super_admin' },
    });
    await screen.findByText('Carrier 1');
    fireEvent.change(screen.getByLabelText('Organization ID (optional)'), {
      target: { value: catalogUser.organizationId },
    });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Apply filters' }));
    await waitFor(() =>
      expect(services.carriers.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ organizationId: catalogUser.organizationId }),
        expect.any(AbortSignal),
      ),
    );
    await userEvent.setup().click(screen.getByRole('button', { name: 'Create carrier' }));
    const modal = within(screen.getByRole('dialog'));
    expect(modal.getByLabelText('Owner organization ID')).toHaveValue(catalogUser.organizationId);
    fireEvent.change(modal.getByLabelText('Owner organization ID'), { target: { value: '' } });
    fireEvent.change(modal.getByLabelText('Name'), { target: { value: ' Global road partner ' } });
    fireEvent.mouseDown(modal.getByLabelText('Transport mode'));
    await userEvent
      .setup()
      .click(screen.getByText('Road', { selector: '.ant-select-item-option-content' }));
    await userEvent.setup().click(modal.getByRole('button', { name: 'Create' }));
    await modal.findByText(i18n.t('validation:uuid'));
    expect(services.carriers.create).not.toHaveBeenCalled();
    fireEvent.change(modal.getByLabelText('Owner organization ID'), {
      target: { value: catalogUser.organizationId },
    });
    await userEvent.setup().click(modal.getByRole('button', { name: 'Create' }));
    await screen.findByText('Carrier created.');
    expect(services.carriers.create).toHaveBeenCalledExactlyOnceWith({
      name: 'Global road partner',
      transportMode: 'ROAD',
      organizationId: catalogUser.organizationId,
    });
    expect(services.carriers.list).toHaveBeenCalledTimes(3);
  });

  it('blocks invalid URL filters and renders a recoverable list error without automatic retries', async () => {
    const services = catalogServices();
    vi.mocked(services.locations.list).mockRejectedValue(new ApiError('SERVICE_UNAVAILABLE', 503));
    await renderCatalog(<LocationsContainer />, { services, path: '/locations?pageSize=101' });
    expect(screen.getByText(i18n.t('catalog:invalidFilters'))).toBeInTheDocument();
    expect(services.locations.list).not.toHaveBeenCalled();
    await userEvent.setup().click(screen.getAllByRole('button', { name: 'Reset' })[0]!);
    await screen.findByText(i18n.t('errors.SERVICE_UNAVAILABLE'));
    expect(services.locations.list).toHaveBeenCalledTimes(1);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Try again' }));
    await waitFor(() => expect(services.locations.list).toHaveBeenCalledTimes(2));
  });

  it('does not keep protected catalog results after logout', async () => {
    const { client, manager } = await renderCatalog(<LocationsContainer />);
    await screen.findByText('Location 1');
    expect(
      client
        .getQueryCache()
        .findAll({ queryKey: ['private'] })
        .some((query) => query.state.data !== undefined),
    ).toBe(true);
    await act(async () => {
      await manager.logout();
    });
    expect(screen.queryByText('Location 1')).not.toBeInTheDocument();
    expect(
      client
        .getQueryCache()
        .findAll({ queryKey: ['private'] })
        .every((query) => query.state.data === undefined),
    ).toBe(true);
  });
});
