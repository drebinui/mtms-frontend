export const locationTypes = ['CITY', 'WAREHOUSE', 'AIRPORT', 'OTHER'] as const;
export const transportModes = ['ROAD', 'AIR'] as const;
export const catalogLimits = { name: 255, city: 100, countryCode: 2, iataCode: 3 } as const;
