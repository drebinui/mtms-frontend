import { z } from 'zod';
import { shipmentStatuses } from '../constants/shipments';
import { legStatuses } from '../constants/operations';
import type { ShipmentEvent } from '../interfaces/api';
import type { HistoryChange } from '../interfaces/operations';
export function historyChange(event: ShipmentEvent): HistoryChange | undefined {
  const value = event.metadata;
  if (event.eventType === 'SHIPMENT_STATUS_CHANGED') {
    const schema = z.enum(shipmentStatuses);
    return {
      kind: 'shipment',
      from: schema.safeParse(value.from).data,
      to: schema.safeParse(value.to).data,
    };
  }
  if (event.eventType === 'LEG_STATUS_CHANGED') {
    const schema = z.enum(legStatuses);
    return {
      kind: 'leg',
      from: schema.safeParse(value.from).data,
      to: schema.safeParse(value.to).data,
    };
  }
  if (event.eventType === 'CARRIER_ASSIGNED') {
    const schema = z.uuid().toLowerCase().nullable();
    return {
      kind: 'carrier',
      from: schema.safeParse(value.from).data,
      to: schema.safeParse(value.to).data,
    };
  }
}
