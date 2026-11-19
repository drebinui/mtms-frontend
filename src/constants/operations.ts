import type { LegStatus, ShipmentStatus } from '../interfaces/api';
export const legStatuses = ['PENDING', 'READY', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as const;
export const eventTypes = [
  'SHIPMENT_CREATED',
  'SHIPMENT_STATUS_CHANGED',
  'LEG_CREATED',
  'LEG_STATUS_CHANGED',
  'CARRIER_ASSIGNED',
] as const;
export const legLimits = { sequence: 2_147_483_647, description: 2000 } as const;
export const legStatusColors = {
  PENDING: 'default',
  READY: 'blue',
  IN_PROGRESS: 'processing',
  COMPLETED: 'success',
  CANCELLED: 'error',
} as const;
export const shipmentTransitions: Record<ShipmentStatus, readonly ShipmentStatus[]> = {
  DRAFT: ['PLANNED', 'CANCELLED'],
  PLANNED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};
export const legTransitions: Record<LegStatus, readonly LegStatus[]> = {
  PENDING: ['READY', 'CANCELLED'],
  READY: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};
export const legMetadataFields = [
  'sequence',
  'transportMode',
  'originLocationId',
  'destinationLocationId',
  'carrierId',
  'plannedDepartureAt',
  'plannedArrivalAt',
  'actualDepartureAt',
  'actualArrivalAt',
] as const;
export const legDateFields = [
  'plannedDepartureAt',
  'plannedArrivalAt',
  'actualDepartureAt',
  'actualArrivalAt',
] as const;
