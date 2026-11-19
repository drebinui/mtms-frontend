import { QueryClient, QueryObserver } from '@tanstack/react-query';
import { describe, expect, it, vi } from 'vitest';
import { synchronizeShipmentQueries } from '../../src/queries/shipmentRealtimeQueries';
import { privateQueryKey } from '../../src/queries/queryKeys';
import type { RealtimeSession, ShipmentSync } from '../../src/interfaces/realtime';
const user = {
  id: '11111111-1111-4111-8111-111111111111',
  organizationId: '22222222-2222-4222-8222-222222222222',
  role: 'dispatcher' as const,
  email: 'test@example.test',
  firstName: 'Test',
  lastName: 'User',
};
const id = '77777777-7777-4777-8777-000000000001';
const other = '77777777-7777-4777-8777-000000000002';
const leg = '88888888-8888-4888-8888-000000000001';
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const key = (resource: string, scope: string, params = {}) =>
    privateQueryKey(1, user, scope, resource, params);
  const keys = {
    detail: key('shipments', 'detail', { id }),
    list: key('shipments', user.organizationId, { page: 1 }),
    route: key('legs', id, { view: 'route' }),
    legs: key('legs', id, { view: 'list', page: 2 }),
    history: key('events', id, { page: 2 }),
    leg: key('legs', 'detail', { id: leg }),
    other: key('shipments', 'detail', { id: other }),
    otherLeg: key('legs', 'detail', { id: other }),
    foreign: privateQueryKey(1, { ...user, role: 'customer' }, id, 'legs', { view: 'route' }),
  };
  for (const [name, k] of Object.entries(keys))
    client.setQueryData(k, name === 'leg' ? { shipmentId: id } : {});
  const session = {
    getSnapshot: () => ({ status: 'authenticated', user, error: null }),
    getGeneration: () => 1,
  } as RealtimeSession;
  return { client, session, keys, key };
}
describe('realtime query synchronization', () => {
  it('refreshes the affected leg, route, all list/history pages and parent; preserves other shipments and principals', async () => {
    const { client, session, keys } = setup();
    await synchronizeShipmentQueries(
      client,
      session,
      id,
      { snapshot: false, events: ['leg:updated', 'leg:status_changed'], legIds: [leg] },
      1,
    );
    for (const name of ['detail', 'route', 'legs', 'history', 'leg'] as const)
      expect(client.getQueryState(keys[name])?.isInvalidated, name).toBe(true);
    for (const name of ['list', 'other', 'otherLeg', 'foreign'] as const)
      expect(client.getQueryState(keys[name])?.isInvalidated, name).toBe(false);
    client.clear();
  });
  it('invalidates history for shipment status, but not a metadata-only notification', async () => {
    const { client, session, keys } = setup();
    await synchronizeShipmentQueries(
      client,
      session,
      id,
      { snapshot: false, events: ['shipment:updated'], legIds: [] },
      1,
    );
    expect(client.getQueryState(keys.list)?.isInvalidated).toBe(true);
    expect(client.getQueryState(keys.history)?.isInvalidated).toBe(false);
    await synchronizeShipmentQueries(
      client,
      session,
      id,
      { snapshot: false, events: ['shipment:status_changed'], legIds: [] },
      1,
    );
    expect(client.getQueryState(keys.history)?.isInvalidated).toBe(true);
    client.clear();
  });
  it('resynchronizes every known child after reconnect and rejects old generations', async () => {
    const { client, session, keys } = setup();
    const changes: ShipmentSync = { snapshot: true, events: [], legIds: [] };
    await synchronizeShipmentQueries(client, session, id, changes, 0);
    expect(client.getQueryState(keys.detail)?.isInvalidated).toBe(false);
    await synchronizeShipmentQueries(client, session, id, changes, 1);
    for (const name of ['detail', 'list', 'route', 'legs', 'history', 'leg'] as const)
      expect(client.getQueryState(keys[name])?.isInvalidated, name).toBe(true);
    expect(client.getQueryState(keys.otherLeg)?.isInvalidated).toBe(false);
    client.clear();
  });
  it('reports failed active REST reads so a subscription alone cannot claim synchronized data', async () => {
    const { client, session, keys } = setup();
    const observer = new QueryObserver(client, {
      queryKey: keys.detail,
      queryFn: vi.fn(async () => {
        throw new Error('Unavailable');
      }),
      retry: false,
    });
    const stop = observer.subscribe(() => {});
    await expect(
      synchronizeShipmentQueries(
        client,
        session,
        id,
        { snapshot: true, events: [], legIds: [] },
        1,
      ),
    ).rejects.toThrow('synchronization');
    stop();
    client.clear();
  });
});

it('cancels an unseeded child read from before reconnect and keeps its late result out of the cache', async () => {
  const { client, session, key } = setup();
  const detail = key('legs', 'detail', { id: 'unseeded' });
  let old!: (value: { status: string }) => void;
  const read = vi
    .fn()
    .mockImplementationOnce(
      () =>
        new Promise<{ status: string }>((resolve) => {
          old = resolve;
        }),
    )
    .mockResolvedValue({ status: 'READY' });
  const observer = new QueryObserver(client, { queryKey: detail, queryFn: read, retry: false });
  const stop = observer.subscribe(() => {});
  await synchronizeShipmentQueries(
    client,
    session,
    id,
    { snapshot: true, events: [], legIds: [] },
    1,
  );
  expect(read).toHaveBeenCalledTimes(2);
  expect(client.getQueryData(detail)).toEqual({ status: 'READY' });
  old({ status: 'PENDING' });
  await Promise.resolve();
  expect(client.getQueryData(detail)).toEqual({ status: 'READY' });
  stop();
  client.clear();
});
