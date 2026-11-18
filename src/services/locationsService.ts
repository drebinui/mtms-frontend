import type { AxiosInstance } from 'axios';
import { catalogEndpoints } from '../constants/api';
import type { CatalogServices } from '../interfaces/catalog';
import type { Location, LocationList } from '../interfaces/api';

export function createLocationsService(http: AxiosInstance): CatalogServices['locations'] {
  return {
    async list(params, signal) {
      return (
        await http.get<{ data: LocationList }>(catalogEndpoints.locations, { params, signal })
      ).data.data;
    },
    async create(input) {
      return (await http.post<{ data: { location: Location } }>(catalogEndpoints.locations, input))
        .data.data.location;
    },
  };
}
