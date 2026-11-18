import { z } from 'zod';
import { shipmentLimits, shipmentStatuses } from '../constants/shipments';
import { paginationFields } from './listSchemas';
import { organizationIdSchema } from './catalogSchemas';
import type { Shipment, ShipmentMetadata, ShipmentMetadataPatch } from '../interfaces/api';

export const shipmentIdSchema = z.uuid().toLowerCase();
const locationId = z
  .string({ error: 'required' })
  .min(1, 'required')
  .uuid('locationId')
  .toLowerCase();
const referenceNumber = z
  .string({ error: 'required' })
  .trim()
  .min(1, 'required')
  .max(shipmentLimits.referenceNumber, 'tooLong');
export const shipmentMetadataSchema = z
  .object({
    referenceNumber,
    originLocationId: locationId,
    destinationLocationId: locationId,
    description: z.string().trim().max(shipmentLimits.description, 'tooLong').nullable().optional(),
  })
  .strict();
export const createShipmentSchema = shipmentMetadataSchema.extend({
  organizationId: organizationIdSchema.optional(),
});
export const shipmentFiltersSchema = z.object({
  ...paginationFields,
  status: z.enum(shipmentStatuses).optional(),
  referenceNumber: z.preprocess(
    (value) => (typeof value === 'string' && !value.trim() ? undefined : value),
    referenceNumber.optional(),
  ),
  organizationId: z.preprocess(
    (value) => (typeof value === 'string' && !value.trim() ? undefined : value),
    organizationIdSchema.optional(),
  ),
});

/** Send only edited metadata; status and owner are deliberately excluded. */
export function buildShipmentPatch(
  current: Shipment,
  input: ShipmentMetadata,
): ShipmentMetadataPatch {
  const parsed = shipmentMetadataSchema.parse(input);
  const patch: ShipmentMetadataPatch = {};
  if (parsed.referenceNumber !== current.referenceNumber)
    patch.referenceNumber = parsed.referenceNumber;
  if (parsed.originLocationId !== current.originLocationId)
    patch.originLocationId = parsed.originLocationId;
  if (parsed.destinationLocationId !== current.destinationLocationId)
    patch.destinationLocationId = parsed.destinationLocationId;
  if (parsed.description !== undefined) {
    const description = parsed.description || null;
    if (description !== (current.description || null)) patch.description = description;
  }
  return patch;
}
