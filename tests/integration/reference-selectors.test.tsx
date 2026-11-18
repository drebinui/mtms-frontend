import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LocationSelectContainer } from '../../src/containers/catalog/LocationSelectContainer';
import { CarrierSelectContainer } from '../../src/containers/catalog/CarrierSelectContainer';
import i18n from '../../src/shared/i18n/index';
import { catalogUser, carrier, location, renderCatalog } from '../helpers/catalog';

beforeEach(async () => {
  await i18n.changeLanguage('en');
});
describe('paginated reference selectors', { timeout: 15000 }, () => {
  it('selects a location beyond the first hundred without entering an ID', async () => {
    const onChange = vi.fn();
    const { services } = await renderCatalog(<LocationSelectContainer onChange={onChange} />);
    await waitFor(() => expect(services.locations.list).toHaveBeenCalledTimes(1));
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Select a location' }));
    expect(
      await screen.findByText(`Location 1 · City · DE · Berlin · Organization · ${location(1).id}`),
    ).toBeInTheDocument();
    const page = screen.getByRole('textbox', { name: 'Go to' });
    fireEvent.change(page, { target: { value: '6' } });
    fireEvent.keyUp(page, { key: 'Enter', keyCode: 13 });
    await waitFor(() =>
      expect(services.locations.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 6 }),
        expect.any(AbortSignal),
      ),
    );
    await userEvent
      .setup()
      .click(
        await screen.findByText(
          `Location 101 · City · DE · Berlin · Organization · ${location(101).id}`,
        ),
      );
    expect(onChange).toHaveBeenCalledExactlyOnceWith(location(101).id);
  });

  it('keeps carrier mode filtering on later pages and preserves the selected label', async () => {
    const selected = carrier(125);
    const { services } = await renderCatalog(
      <CarrierSelectContainer transportMode="ROAD" value={selected.id} selected={selected} />,
    );
    await waitFor(() => expect(services.carriers.list).toHaveBeenCalledTimes(1));
    expect(
      screen.getByText(`Carrier 125 · Road · Organization · ${selected.id}`),
    ).toBeInTheDocument();
    fireEvent.mouseDown(screen.getByRole('combobox', { name: 'Select a carrier' }));
    const page = screen.getByRole('textbox', { name: 'Go to' });
    fireEvent.change(page, { target: { value: '6' } });
    fireEvent.keyUp(page, { key: 'Enter', keyCode: 13 });
    await waitFor(() =>
      expect(services.carriers.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ page: 6, transportMode: 'ROAD' }),
        expect.any(AbortSignal),
      ),
    );
    expect(
      await screen.findByText(`Carrier 101 · Road · Organization · ${carrier(101).id}`),
    ).toBeInTheDocument();
  });

  it('requires a scope for global pickers and safely falls back to an unresolved selected ID', async () => {
    const unresolved = location(200).id;
    const { services } = await renderCatalog(<LocationSelectContainer value={unresolved} />, {
      user: { ...catalogUser, role: 'super_admin' },
    });
    expect(screen.getByRole('combobox')).toBeDisabled();
    expect(screen.getByText(i18n.t('catalog:selectOrganization'))).toBeInTheDocument();
    expect(
      screen.getByText(i18n.t('catalog:unknownReference', { id: unresolved })),
    ).toBeInTheDocument();
    expect(services.locations.list).not.toHaveBeenCalled();
  });
});
