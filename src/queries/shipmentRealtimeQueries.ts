import { useEffect } from 'react';
import { useQueryClient, type Query, type QueryClient } from '@tanstack/react-query';
import { useSession } from '../hooks/useSession';
import type { RealtimeSession, ShipmentSync } from '../interfaces/realtime';
import { privateResourceKey } from './queryKeys';
export async function synchronizeShipmentQueries(
  client: QueryClient,
  session: RealtimeSession,
  shipmentId: string,
  changes: ShipmentSync,
  generation: number,
) {
  const user = session.getSnapshot().user;
  if (!user || generation !== session.getGeneration()) return;
  const prefix = privateResourceKey(generation, user, 'shipments').slice(0, 5);
  const legsChanged = changes.snapshot || changes.events.some((event) => event.startsWith('leg:'));
  const listsChanged =
    changes.snapshot || changes.events.some((event) => event.startsWith('shipment:'));
  const historyChanged = legsChanged || changes.events.includes('shipment:status_changed');
  const matches = (query: Query) => {
    const key = query.queryKey;
    if (!prefix.every((part, index) => key[index] === part)) return false;
    const params = key[7] && typeof key[7] === 'object' ? (key[7] as Record<string, unknown>) : {};
    if (key[5] === 'shipments')
      return key[6] === 'detail' ? params.id === shipmentId : listsChanged;
    if (key[5] === 'events') return historyChanged && key[6] === shipmentId;
    if (key[5] !== 'legs' || !legsChanged) return false;
    if (key[6] === shipmentId) return true;
    const data = query.state.data;
    return (
      key[6] === 'detail' &&
      (changes.legIds.includes(String(params.id)) ||
        (changes.snapshot &&
          ((!data && query.isActive()) ||
            (!!data &&
              typeof data === 'object' &&
              'shipmentId' in data &&
              data.shipmentId === shipmentId))))
    );
  };
  // A first read without cached data is otherwise reused by invalidateQueries.
  // Abort it as well so every read after an acknowledged subscription is fresh.
  await client.cancelQueries({
    predicate: (query) => matches(query) && query.state.fetchStatus === 'fetching',
  });
  if (generation !== session.getGeneration()) return;
  await client.invalidateQueries({ predicate: matches });
  if (generation !== session.getGeneration()) return;
  if (
    client
      .getQueryCache()
      .findAll({ type: 'active', predicate: matches })
      .some((query) => query.state.status === 'error')
  )
    throw new Error('Shipment synchronization failed');
}
export function useRefreshShipment(id: string | null) {
  const client = useQueryClient();
  const { manager } = useSession();
  return async () => {
    try {
      if (id)
        await synchronizeShipmentQueries(
          client,
          manager,
          id,
          { snapshot: true, events: [], legIds: [] },
          manager.getGeneration(),
        );
    } catch {
      /* Query views or the session recovery view expose the failure. */
    }
  };
}
/** A list has no organization-wide subscription; resync it on an actual tab return. */
export function useShipmentListVisibilityRefresh() {
  const client = useQueryClient();
  const { manager } = useSession();
  useEffect(() => {
    let previous = document.visibilityState;
    const onVisibility = () => {
      const returned = previous === 'hidden' && document.visibilityState === 'visible';
      previous = document.visibilityState;
      if (!returned) return;
      try {
        const generation = manager.getGeneration();
        const user = manager.getSnapshot().user;
        if (user)
          void client.invalidateQueries({
            queryKey: privateResourceKey(generation, user, 'shipments'),
            predicate: (query) => query.queryKey[6] !== 'detail',
          });
      } catch {
        /* The session manager clears protected state on coordination failure. */
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [client, manager]);
}
