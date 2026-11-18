export const locationTypes = ['CITY', 'WAREHOUSE', 'AIRPORT', 'OTHER'] as const;
export const transportModes = ['ROAD', 'AIR'] as const;
export const catalogPagination = {
  page: 1,
  pageSize: 20,
  maxPage: 1_000_000,
  maxPageSize: 100,
} as const;
export const catalogPageSizes = [20, 50, 100];
export const catalogLimits = { name: 255, city: 100, countryCode: 2, iataCode: 3 } as const;
