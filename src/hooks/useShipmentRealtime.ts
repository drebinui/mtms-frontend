import { useContext, useEffect, useSyncExternalStore } from 'react';
import { RealtimeContext } from '../app/realtimeContext';
import type { RealtimeSnapshot } from '../interfaces/realtime';
const fallback: RealtimeSnapshot = { shipmentId: null, status: 'offline', canRead: true };
const getFallback = () => fallback;
const noSubscription = () => () => {};
export function useShipmentRealtime(shipmentId: string | null) {
  const realtime = useContext(RealtimeContext);
  const state = useSyncExternalStore(
    realtime?.subscribe ?? noSubscription,
    realtime?.getSnapshot ?? getFallback,
    getFallback,
  );
  useEffect(
    () => (shipmentId && realtime ? realtime.watch(shipmentId) : undefined),
    [realtime, shipmentId],
  );
  return {
    status: realtime && state.shipmentId !== shipmentId ? ('connecting' as const) : state.status,
    canRead: !realtime || (state.shipmentId === shipmentId && state.canRead),
    retry: realtime?.retry ?? (() => {}),
  };
}
