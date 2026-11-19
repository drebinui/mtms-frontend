import type { SessionManager } from '../services/sessionService';
export type ShipmentNotification =
  'shipment:updated' | 'shipment:status_changed' | 'leg:updated' | 'leg:status_changed';
export type RealtimeStatus = 'idle' | 'connecting' | 'subscribing' | 'syncing' | 'live' | 'offline';
export interface RealtimeSnapshot {
  shipmentId: string | null;
  status: RealtimeStatus;
  canRead: boolean;
}
export interface ShipmentSync {
  snapshot: boolean;
  events: ShipmentNotification[];
  legIds: string[];
}
export type RealtimeSession = Pick<
  SessionManager,
  'getSnapshot' | 'getGeneration' | 'subscribe' | 'getAccessToken' | 'refreshAfter401'
>;
export interface ShipmentSocket {
  auth: unknown;
  on(event: string, callback: (data?: unknown) => void): unknown;
  removeAllListeners(): unknown;
  connect(): unknown;
  disconnect(): unknown;
  timeout(milliseconds: number): {
    emit(
      event: 'shipment:subscribe' | 'shipment:unsubscribe',
      payload: { shipmentId: string },
      callback: (error: unknown, result?: unknown) => void,
    ): unknown;
  };
}
export interface RealtimeOptions {
  session: RealtimeSession;
  createSocket: (token: string) => ShipmentSocket;
  synchronize: (shipmentId: string, changes: ShipmentSync, generation: number) => Promise<void>;
}
