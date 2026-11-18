export const shipmentStatuses = [
  'DRAFT',
  'PLANNED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELLED',
] as const;
export const shipmentLimits = { referenceNumber: 100, description: 10_000 } as const;
export const shipmentStatusColors = {
  DRAFT: 'default',
  PLANNED: 'blue',
  IN_PROGRESS: 'processing',
  COMPLETED: 'success',
  CANCELLED: 'error',
} as const;
