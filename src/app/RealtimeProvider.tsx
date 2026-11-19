import { useEffect, type ReactNode } from 'react';
import type { ShipmentRealtime } from '../realtime/shipmentRealtime';
import { RealtimeContext } from './realtimeContext';
export function RealtimeProvider({
  realtime,
  children,
}: {
  realtime: ShipmentRealtime;
  children: ReactNode;
}) {
  useEffect(() => {
    realtime.start();
    return realtime.stop;
  }, [realtime]);
  return <RealtimeContext.Provider value={realtime}>{children}</RealtimeContext.Provider>;
}
