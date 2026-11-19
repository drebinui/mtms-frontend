import { vi } from 'vitest';
import type { Leg, ShipmentEvent } from '../../src/interfaces/api';
import type { LegsService } from '../../src/interfaces/operations';
import { ApiError } from '../../src/services/apiErrors';
import { catalogUser, location } from './catalog';
export const defaultShipmentId = '77777777-7777-4777-8777-000000000001';
export function leg(sequence = 1, shipmentId = defaultShipmentId): Leg {
  return {
    id: `88888888-8888-4888-8888-${String(sequence).padStart(12, '0')}`,
    shipmentId,
    sequence,
    transportMode: 'ROAD',
    originLocationId: location(1).id,
    destinationLocationId: location(2).id,
    carrierId: null,
    status: 'PENDING',
    plannedDepartureAt: null,
    plannedArrivalAt: null,
    actualDepartureAt: null,
    actualArrivalAt: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };
}
export function event(index = 1, shipmentId = defaultShipmentId): ShipmentEvent {
  return {
    id: `99999999-9999-4999-8999-${String(index).padStart(12, '0')}`,
    shipmentId,
    shipmentLegId: null,
    eventType: 'SHIPMENT_CREATED',
    createdBy: catalogUser.id,
    description: null,
    metadata: {},
    createdAt: '2026-01-01T00:00:00Z',
  };
}
export function legsService(initial: Leg[] = []): LegsService {
  let records = [...initial];
  let counter = 1000;
  return {
    list: vi.fn(async (shipmentId, { page = 1, pageSize = 20, status, transportMode }) => {
      const values = records
        .filter(
          (leg) =>
            leg.shipmentId === shipmentId &&
            (!status || leg.status === status) &&
            (!transportMode || leg.transportMode === transportMode),
        )
        .sort((a, b) => a.sequence - b.sequence);
      return {
        legs: values.slice((page - 1) * pageSize, page * pageSize),
        pagination: {
          page,
          pageSize,
          total: values.length,
          totalPages: Math.ceil(values.length / pageSize),
        },
      };
    }),
    route: vi.fn(async (shipmentId) =>
      records
        .filter((leg) => leg.shipmentId === shipmentId)
        .slice()
        .sort((a, b) => a.sequence - b.sequence),
    ),
    get: vi.fn(async (id) => {
      const value = records.find((leg) => leg.id === id);
      if (!value) throw new ApiError('NOT_FOUND', 404);
      return value;
    }),
    create: vi.fn(async (shipmentId, input) => {
      const value: Leg = {
        ...leg(++counter, shipmentId),
        ...input,
        carrierId: input.carrierId ?? null,
        plannedDepartureAt: input.plannedDepartureAt ?? null,
        plannedArrivalAt: input.plannedArrivalAt ?? null,
      };
      records.push(value);
      return value;
    }),
    update: vi.fn(async (id, input) => {
      const current = records.find((leg) => leg.id === id);
      if (!current) throw new ApiError('NOT_FOUND', 404);
      const value = { ...current, ...input, updatedAt: '2026-02-01T00:00:00Z' };
      records = records.map((leg) => (leg.id === id ? value : leg));
      return value;
    }),
    command: vi.fn(async (id, input) => {
      const current = records.find((leg) => leg.id === id);
      if (!current) throw new ApiError('NOT_FOUND', 404);
      const change =
        input.eventType === 'CARRIER_ASSIGNED'
          ? { carrierId: input.metadata.carrierId }
          : { status: input.metadata.status };
      records = records.map((leg) => (leg.id === id ? { ...leg, ...change } : leg));
      return {
        ...event(++counter, current.shipmentId),
        shipmentLegId: id,
        eventType: input.eventType,
        description: input.description ?? null,
        metadata: {
          from: input.eventType === 'CARRIER_ASSIGNED' ? current.carrierId : current.status,
          to:
            input.eventType === 'CARRIER_ASSIGNED'
              ? input.metadata.carrierId
              : input.metadata.status,
        },
      };
    }),
  };
}
