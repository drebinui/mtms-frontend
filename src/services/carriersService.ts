import type { AxiosInstance } from 'axios';
import { catalogEndpoints } from '../constants/api';
import type { CatalogServices } from '../interfaces/catalog';
import type { Carrier, CarrierList } from '../interfaces/api';

export function createCarriersService(http: AxiosInstance): CatalogServices['carriers'] {
  return {
    async list(params, signal) {
      return (await http.get<{ data: CarrierList }>(catalogEndpoints.carriers, { params, signal }))
        .data.data;
    },
    async create(input) {
      return (await http.post<{ data: { carrier: Carrier } }>(catalogEndpoints.carriers, input))
        .data.data.carrier;
    },
  };
}
