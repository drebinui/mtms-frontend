import { io } from 'socket.io-client';
import { realtimeTiming } from '../constants/realtime';
import type { ShipmentSocket } from '../interfaces/realtime';
export function createShipmentSocket(accessToken: string): ShipmentSocket {
  return io({
    auth: { accessToken },
    autoConnect: false,
    forceNew: true,
    reconnection: false,
    timeout: realtimeTiming.connect,
    closeOnBeforeunload: true,
  });
}
