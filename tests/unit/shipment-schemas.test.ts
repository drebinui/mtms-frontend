import { describe, expect, it } from 'vitest';
import {
  buildShipmentPatch,
  createShipmentSchema,
  shipmentFiltersSchema,
  shipmentMetadataSchema,
} from '../../src/services/shipmentSchemas';
import type { Shipment } from '../../src/interfaces/api';

const original: Shipment = {
  id: '77777777-7777-4777-8777-000000000001',
  organizationId: '22222222-2222-4222-8222-222222222222',
  referenceNumber: 'REF-1',
  originLocationId: '55555555-5555-4555-8555-000000000001',
  destinationLocationId: '55555555-5555-4555-8555-000000000002',
  description: 'Original',
  status: 'DRAFT',
  createdBy: '11111111-1111-4111-8111-111111111111',
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
};
const metadata = {
  referenceNumber: original.referenceNumber,
  originLocationId: original.originLocationId,
  destinationLocationId: original.destinationLocationId,
  description: original.description,
};
describe('shipment contract validation and metadata patches', () => {
  it('normalizes whitespace while preserving exact reference case and allowing equal endpoints', () => {
    expect(
      createShipmentSchema.parse({
        ...metadata,
        referenceNumber: ' Ref-1 ',
        description: ' Text ',
        destinationLocationId: original.originLocationId,
      }),
    ).toMatchObject({
      referenceNumber: 'Ref-1',
      description: 'Text',
      destinationLocationId: original.originLocationId,
    });
  });
  it.each([
    { referenceNumber: ' ' },
    { referenceNumber: 'x'.repeat(101) },
    { originLocationId: 'unknown' },
    { description: 'x'.repeat(10001) },
    { status: 'PLANNED' },
    { weight: 100 },
  ])('rejects invalid or unsupported creation fields %o', (change) => {
    expect(createShipmentSchema.safeParse({ ...metadata, ...change }).success).toBe(false);
  });
  it('sends only changed fields and omits an untouched description', () => {
    expect(buildShipmentPatch(original, metadata)).toEqual({});
    expect(
      buildShipmentPatch(original, {
        ...metadata,
        referenceNumber: ' Ref-2 ',
        description: undefined,
      }),
    ).toEqual({ referenceNumber: 'Ref-2' });
  });
  it('clears description with null while keeping a blank existing description unchanged', () => {
    expect(buildShipmentPatch(original, { ...metadata, description: ' ' })).toEqual({
      description: null,
    });
    expect(
      buildShipmentPatch({ ...original, description: null }, { ...metadata, description: '' }),
    ).toEqual({});
  });
  it('excludes status and ownership from the editable metadata contract', () => {
    expect(
      shipmentMetadataSchema.safeParse({ ...metadata, organizationId: original.organizationId })
        .success,
    ).toBe(false);
    expect(shipmentMetadataSchema.safeParse({ ...metadata, status: 'COMPLETED' }).success).toBe(
      false,
    );
  });
  it('parses supported exact filters and rejects repeated or out-of-range pagination', () => {
    expect(
      shipmentFiltersSchema.parse({
        page: '2',
        pageSize: '50',
        referenceNumber: ' Ref-1 ',
        status: 'DRAFT',
      }),
    ).toMatchObject({ page: 2, pageSize: 50, referenceNumber: 'Ref-1', status: 'DRAFT' });
    expect(shipmentFiltersSchema.safeParse({ page: ['1', '2'] }).success).toBe(false);
    expect(shipmentFiltersSchema.safeParse({ pageSize: '101' }).success).toBe(false);
  });
});
