import { z } from 'zod';
import { transportModes } from '../constants/catalog';
import {
  legDateFields,
  legLimits,
  legMetadataFields,
  legStatuses,
  eventTypes,
} from '../constants/operations';
import { paginationFields } from './listSchemas';
import type { Leg, LegPatch } from '../interfaces/api';
import type { LegFormValues } from '../interfaces/operations';
const locationId = z
  .string({ error: 'required' })
  .min(1, 'required')
  .uuid('locationId')
  .toLowerCase();
export const nullableCarrier = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.string().uuid('carrierId').toLowerCase().nullable().optional(),
);
export const instantSchema = z.preprocess(
  (value) => (value === '' ? undefined : value),
  z.iso.datetime({ offset: true, error: 'instant' }).nullable().optional(),
);
const fields = {
  sequence: z
    .number({ error: 'required' })
    .int('sequence')
    .min(1, 'sequence')
    .max(legLimits.sequence, 'sequence'),
  transportMode: z.enum(transportModes, { error: 'required' }),
  originLocationId: locationId,
  destinationLocationId: locationId,
  carrierId: nullableCarrier,
  plannedDepartureAt: instantSchema,
  plannedArrivalAt: instantSchema,
};
function datesInOrder(
  value: {
    plannedDepartureAt?: string | null;
    plannedArrivalAt?: string | null;
    actualDepartureAt?: string | null;
    actualArrivalAt?: string | null;
  },
  context: z.RefinementCtx,
) {
  for (const [departure, arrival] of [
    ['plannedDepartureAt', 'plannedArrivalAt'],
    ['actualDepartureAt', 'actualArrivalAt'],
  ] as const) {
    if (
      value[departure] &&
      value[arrival] &&
      Date.parse(value[arrival]!) < Date.parse(value[departure]!)
    )
      context.addIssue({ code: 'custom', path: [arrival], message: 'chronology' });
  }
}
export const createLegSchema = z.object(fields).strict().superRefine(datesInOrder);
export const editLegSchema = z
  .object({ ...fields, actualDepartureAt: instantSchema, actualArrivalAt: instantSchema })
  .strict()
  .superRefine(datesInOrder);
export const legFiltersSchema = z.object({
  ...paginationFields,
  status: z.enum(legStatuses).optional(),
  transportMode: z.enum(transportModes).optional(),
});
export const eventFiltersSchema = z.object({
  ...paginationFields,
  eventType: z.enum(eventTypes).optional(),
  shipmentLegId: z.uuid('uuid').toLowerCase().optional(),
});
export const commandDescriptionSchema = z.preprocess(
  (value) => (typeof value === 'string' && !value.trim() ? undefined : value),
  z.string().trim().max(legLimits.description, 'tooLong').nullable().optional(),
);
export function buildLegPatch(current: Leg, input: LegFormValues): LegPatch {
  const values = editLegSchema.parse(input);
  const patch: LegPatch = {};
  for (const field of legMetadataFields) {
    if ((legDateFields as readonly string[]).includes(field)) {
      const key = field as (typeof legDateFields)[number];
      const value = values[key] ?? null;
      if ((value ? Date.parse(value) : null) !== (current[key] ? Date.parse(current[key]!) : null))
        patch[key] = value;
    } else if (field === 'carrierId') {
      const value = values.carrierId ?? null;
      if (value !== current.carrierId) patch.carrierId = value;
    } else if (field === 'sequence') {
      if (values.sequence !== current.sequence) patch.sequence = values.sequence;
    } else if (field === 'transportMode') {
      if (values.transportMode !== current.transportMode)
        patch.transportMode = values.transportMode;
    } else if (field === 'originLocationId' || field === 'destinationLocationId') {
      if (values[field] !== current[field]) patch[field] = values[field];
    }
  }
  return patch;
}
