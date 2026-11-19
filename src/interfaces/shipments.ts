import type {
  CreateShipment,
  Shipment,
  ShipmentFilters,
  ShipmentList,
  ShipmentMetadataPatch,
  ShipmentStatus,
  EventFilters,
  EventList,
} from './api';

export interface ShipmentsService {
  list(filters: ShipmentFilters, signal?: AbortSignal): Promise<ShipmentList>;
  get(id: string, signal?: AbortSignal): Promise<Shipment>;
  create(input: CreateShipment): Promise<Shipment>;
  update(id: string, input: ShipmentMetadataPatch): Promise<Shipment>;
  transition(id: string, status: ShipmentStatus): Promise<Shipment>;
  events(id: string, filters: EventFilters, signal?: AbortSignal): Promise<EventList>;
}
