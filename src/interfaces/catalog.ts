import type {
  Carrier,
  CarrierFilters,
  CarrierList,
  CreateCarrier,
  CreateLocation,
  Location,
  LocationFilters,
  LocationList,
} from './api';

export interface CatalogServices {
  locations: {
    list(filters: LocationFilters, signal?: AbortSignal): Promise<LocationList>;
    create(input: CreateLocation): Promise<Location>;
  };
  carriers: {
    list(filters: CarrierFilters, signal?: AbortSignal): Promise<CarrierList>;
    create(input: CreateCarrier): Promise<Carrier>;
  };
}
export type CatalogResource = keyof CatalogServices;
