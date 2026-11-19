import { fireEvent, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import i18n from '../../src/shared/i18n/index';
import { renderShipments, shipment } from '../helpers/shipments';
beforeEach(async () => {
  await i18n.changeLanguage('en');
});
it('keeps REST detail and refresh available without a socket provider', async () => {
  const { service } = await renderShipments({ path: '/shipments/' + shipment().id });
  await screen.findByRole('heading', { name: 'REF-1' });
  expect(screen.getByText('Live updates unavailable')).toBeVisible();
  const calls = vi.mocked(service.get).mock.calls.length;
  fireEvent.click(screen.getAllByRole('button', { name: 'Refresh' })[0]!);
  await waitFor(() => expect(service.get).toHaveBeenCalledTimes((calls ?? 1) + 1));
}, 20000);
it('refreshes a fresh shipment list on hidden-to-visible, without a window-focus request', async () => {
  const { service } = await renderShipments();
  await screen.findByRole('link', { name: 'REF-1' });
  fireEvent.focus(window);
  expect(service.list).toHaveBeenCalledTimes(1);
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
  fireEvent(document, new Event('visibilitychange'));
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  fireEvent(document, new Event('visibilitychange'));
  await waitFor(() => expect(service.list).toHaveBeenCalledTimes(2));
}, 20000);

it('does not refetch protected lists when session coordination fails during a tab return', async () => {
  const { service, manager } = await renderShipments();
  await screen.findByRole('link', { name: 'REF-1' });
  vi.spyOn(manager, 'getGeneration').mockImplementationOnce(() => {
    throw new Error('Storage unavailable');
  });
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
  fireEvent(document, new Event('visibilitychange'));
  Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
  fireEvent(document, new Event('visibilitychange'));
  expect(service.list).toHaveBeenCalledTimes(1);
}, 20000);
