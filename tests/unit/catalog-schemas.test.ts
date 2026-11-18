import { describe, expect, it } from 'vitest';
import {
  carrierFiltersSchema,
  createCarrierSchema,
  createLocationSchema,
  locationFiltersSchema,
} from '../../src/services/catalogSchemas';

const airport = {
  name: ' Airport ',
  type: 'AIRPORT',
  countryCode: ' de ',
  city: ' Berlin ',
  latitude: 52,
  longitude: 13,
  iataCode: ' ber ',
};
describe('reference contract validation', () => {
  it('normalizes names and codes without coercing coordinates from strings', () => {
    expect(createLocationSchema.parse(airport)).toMatchObject({
      name: 'Airport',
      countryCode: 'DE',
      city: 'Berlin',
      iataCode: 'BER',
    });
    expect(createLocationSchema.safeParse({ ...airport, latitude: '52' }).success).toBe(false);
  });
  it.each([
    { type: 'CITY' },
    { latitude: -91 },
    { longitude: 181 },
    { countryCode: 'DEU' },
    { iataCode: 'BE' },
    { name: '  ' },
  ])('rejects invalid location fields %o', (change) => {
    expect(createLocationSchema.safeParse({ ...airport, ...change }).success).toBe(false);
  });
  it('omits blank optional values and accepts zero coordinates', () => {
    expect(
      createLocationSchema.parse({
        ...airport,
        type: 'CITY',
        city: '',
        iataCode: '',
        latitude: 0,
        longitude: 0,
      }),
    ).toMatchObject({ city: undefined, iataCode: undefined, latitude: 0, longitude: 0 });
  });
  it('accepts only existing carrier fields and modes', () => {
    expect(
      createCarrierSchema.parse({ name: ' Road partner ', transportMode: 'ROAD' }),
    ).toMatchObject({ name: 'Road partner', transportMode: 'ROAD' });
    expect(createCarrierSchema.safeParse({ name: 'Partner', transportMode: 'SEA' }).success).toBe(
      false,
    );
    expect(
      createCarrierSchema.safeParse({ name: 'Partner', transportMode: 'AIR', shared: true })
        .success,
    ).toBe(false);
  });
  it('validates pagination and preserves exact city filters', () => {
    expect(
      locationFiltersSchema.parse({
        page: '6',
        pageSize: '20',
        city: ' New York ',
        countryCode: 'us',
      }),
    ).toMatchObject({ page: 6, pageSize: 20, city: 'New York', countryCode: 'US' });
    for (const page of ['0', '-1', '1.5', '1e2', '1000001', ['1', '2']])
      expect(locationFiltersSchema.safeParse({ page }).success).toBe(false);
    expect(carrierFiltersSchema.safeParse({ pageSize: '101' }).success).toBe(false);
    expect(carrierFiltersSchema.safeParse({ organizationId: 'unknown' }).success).toBe(false);
  });
});
