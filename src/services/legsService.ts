import type { AxiosInstance } from 'axios';
import { legEndpoints } from '../constants/api';
import { paginationDefaults } from '../constants/pagination';
import type { Leg, LegList, ShipmentEvent } from '../interfaces/api';
import type { LegsService } from '../interfaces/operations';
import { ApiError } from './apiErrors';

/** Reject detectable changes between pages instead of claiming a complete snapshot. */
export async function collectRoute(
  list: (page: number) => Promise<LegList>,
  shipmentId: string,
): Promise<Leg[]> {
  const first = await list(1);
  const records = [...first.legs];
  for (let page = 2; page <= first.pagination.totalPages; page++) {
    const next = await list(page);
    if (
      next.pagination.page !== page ||
      next.pagination.total !== first.pagination.total ||
      next.pagination.totalPages !== first.pagination.totalPages ||
      next.pagination.pageSize !== first.pagination.pageSize
    )
      throw new ApiError('ROUTE_CHANGED');
    records.push(...next.legs);
  }
  if (
    records.length !== first.pagination.total ||
    new Set(records.map((record) => record.id)).size !== records.length ||
    records.some((record) => record.shipmentId !== shipmentId)
  )
    throw new ApiError('ROUTE_CHANGED');
  return records.sort((a, b) => a.sequence - b.sequence);
}
export function createLegsService(http: AxiosInstance): LegsService {
  const list: LegsService['list'] = async (shipmentId, params, signal) =>
    (await http.get<{ data: LegList }>(legEndpoints.list(shipmentId), { params, signal })).data
      .data;
  return {
    list,
    route: (shipmentId, signal) =>
      collectRoute(
        (page) => list(shipmentId, { page, pageSize: paginationDefaults.maxPageSize }, signal),
        shipmentId,
      ),
    async get(id, signal) {
      return (await http.get<{ data: { leg: Leg } }>(legEndpoints.detail(id), { signal })).data.data
        .leg;
    },
    async create(shipmentId, input) {
      return (await http.post<{ data: { leg: Leg } }>(legEndpoints.list(shipmentId), input)).data
        .data.leg;
    },
    async update(id, input) {
      return (await http.patch<{ data: { leg: Leg } }>(legEndpoints.detail(id), input)).data.data
        .leg;
    },
    async command(id, input) {
      return (await http.post<{ data: { event: ShipmentEvent } }>(legEndpoints.events(id), input))
        .data.data.event;
    },
  };
}
