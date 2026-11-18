import { z } from 'zod';
import {
  catalogLimits,
  catalogPagination,
  locationTypes,
  transportModes,
} from '../constants/catalog';

const optionalText = (schema: z.ZodType<string>) =>
  z.preprocess(
    (value) => (value === null || (typeof value === 'string' && !value.trim()) ? undefined : value),
    schema.optional(),
  );
const name = z
  .string({ error: 'required' })
  .trim()
  .min(1, 'required')
  .max(catalogLimits.name, 'tooLong');
const countryCode = z
  .string({ error: 'required' })
  .trim()
  .toUpperCase()
  .regex(/^[A-Z]{2}$/, 'countryCode');
const city = optionalText(z.string().trim().max(catalogLimits.city, 'tooLong'));
const iataCode = optionalText(
  z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{3}$/, 'iataCode'),
);
export const organizationIdSchema = z
  .string({ error: 'required' })
  .trim()
  .uuid('uuid')
  .toLowerCase();
const organizationId = optionalText(organizationIdSchema);
export const createCarrierSchema = z
  .object({
    organizationId,
    name,
    transportMode: z.enum(transportModes, { error: 'required' }),
  })
  .strict();
export const createLocationSchema = z
  .object({
    organizationId,
    name,
    type: z.enum(locationTypes, { error: 'required' }),
    countryCode,
    city,
    latitude: z.number({ error: 'required' }).min(-90, 'latitude').max(90, 'latitude'),
    longitude: z.number({ error: 'required' }).min(-180, 'longitude').max(180, 'longitude'),
    iataCode,
  })
  .strict()
  .refine((input) => !input.iataCode || input.type === 'AIRPORT', {
    path: ['iataCode'],
    message: 'iataAirport',
  });

const pageNumber = (maximum: number, fallback: number) =>
  z.preprocess(
    (value) => (typeof value === 'string' && /^[1-9]\d*$/.test(value) ? Number(value) : value),
    z.number().int().min(1).max(maximum).default(fallback),
  );
const pagination = {
  page: pageNumber(catalogPagination.maxPage, catalogPagination.page),
  pageSize: pageNumber(catalogPagination.maxPageSize, catalogPagination.pageSize),
  organizationId,
};
export const locationFiltersSchema = z.object({
  ...pagination,
  type: z.enum(locationTypes).optional(),
  countryCode: optionalText(countryCode),
  city,
  iataCode,
});
export const carrierFiltersSchema = z.object({
  ...pagination,
  transportMode: z.enum(transportModes).optional(),
});
