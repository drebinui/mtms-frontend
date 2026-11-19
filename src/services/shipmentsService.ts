import type { AxiosInstance } from 'axios';
import { shipmentEndpoints } from '../constants/api';
import type { Shipment, ShipmentList, EventList } from '../interfaces/api';
import type { ShipmentsService } from '../interfaces/shipments';

export function createShipmentsService(http: AxiosInstance): ShipmentsService {
  return {
    async transition(id, status) {
      return (
        await http.patch<{ data: { shipment: Shipment } }>(shipmentEndpoints.detail(id), { status })
      ).data.data.shipment;
    },
    async events(id, params, signal) {
      return (await http.get<{ data: EventList }>(shipmentEndpoints.events(id), { params, signal }))
        .data.data;
    },
    async list(params, signal) {
      return (await http.get<{ data: ShipmentList }>(shipmentEndpoints.list, { params, signal }))
        .data.data;
    },
    async get(id, signal) {
      return (
        await http.get<{ data: { shipment: Shipment } }>(shipmentEndpoints.detail(id), { signal })
      ).data.data.shipment;
    },
    async create(input) {
      return (await http.post<{ data: { shipment: Shipment } }>(shipmentEndpoints.list, input)).data
        .data.shipment;
    },
    async update(id, input) {
      return (
        await http.patch<{ data: { shipment: Shipment } }>(shipmentEndpoints.detail(id), input)
      ).data.data.shipment;
    },
  };
}
