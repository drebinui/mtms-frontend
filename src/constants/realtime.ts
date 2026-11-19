export const shipmentNotifications = [
  'shipment:updated',
  'shipment:status_changed',
  'leg:updated',
  'leg:status_changed',
] as const;
export const realtimeTiming = {
  connect: 10000,
  acknowledge: 5000,
  coalesce: 100,
  retry: 1000,
  maxRetry: 15000,
  maxLegIds: 100,
} as const;
