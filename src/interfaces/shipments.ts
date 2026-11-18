import type {
  CreateShipment,
  Shipment,
  ShipmentFilters,
  ShipmentList,
  ShipmentMetadataPatch,
} from './api';

export interface ShipmentsService {
  list(filters: ShipmentFilters, signal?: AbortSignal): Promise<ShipmentList>;
  get(id: string, signal?: AbortSignal): Promise<Shipment>;
  create(input: CreateShipment): Promise<Shipment>;
  update(id: string, input: ShipmentMetadataPatch): Promise<Shipment>;
}
