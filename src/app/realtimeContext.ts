import { createContext } from 'react';
import type { ShipmentRealtime } from '../realtime/shipmentRealtime';
export const RealtimeContext = createContext<ShipmentRealtime | null>(null);
