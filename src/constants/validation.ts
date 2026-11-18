export const authLimits = {
  email: 254,
  password: 128,
  passwordMinimum: 8,
  name: 100,
  organizationName: 255,
} as const;
export const validationMessages = [
  'required',
  'email',
  'tooLong',
  'passwordShort',
  'passwordWhitespace',
  'uuid',
  'countryCode',
  'iataCode',
  'iataAirport',
  'latitude',
  'longitude',
  'locationId',
] as const;
