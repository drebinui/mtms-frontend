import { Route, Routes } from 'react-router';
import type { ReactNode } from 'react';
import { vi } from 'vitest';
import { ShipmentsContext } from '../../src/app/shipmentsContext';
import type { Shipment, User } from '../../src/interfaces/api';
import type { CatalogServices } from '../../src/interfaces/catalog';
import type { ShipmentsService } from '../../src/interfaces/shipments';
import { ApiError } from '../../src/services/apiErrors';
import ShipmentListContainer from '../../src/containers/shipments/ShipmentListContainer';
import ShipmentCreateContainer from '../../src/containers/shipments/ShipmentCreateContainer';
import ShipmentDetailContainer from '../../src/containers/shipments/ShipmentDetailContainer';
import { StatusContainer } from '../../src/containers/status/StatusContainer';
import { catalogUser, location, renderCatalog } from './catalog';

export function shipment(index = 1, organizationId = catalogUser.organizationId): Shipment {
  return {
    id: `77777777-7777-4777-8777-${String(index).padStart(12, '0')}`,
    organizationId,
    referenceNumber: `REF-${index}`,
    originLocationId: location(1, organizationId).id,
    destinationLocationId: location(2, organizationId).id,
    status: 'DRAFT',
    description: 'Original description',
    createdBy: catalogUser.id,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };
}
export function shipmentsService(): ShipmentsService {
  const records = Array.from({ length: 45 }, (_, index) => shipment(index + 1));
  return {
    list: vi.fn(async ({ page = 1, pageSize = 20, status, referenceNumber, organizationId }) => {
      const filtered = records.filter(
        (record) =>
          (!status || record.status === status) &&
          (!referenceNumber || record.referenceNumber === referenceNumber) &&
          (!organizationId || record.organizationId === organizationId),
      );
      return {
        shipments: filtered.slice((page - 1) * pageSize, page * pageSize),
        pagination: {
          page,
          pageSize,
          total: filtered.length,
          totalPages: Math.ceil(filtered.length / pageSize),
        },
      };
    }),
    get: vi.fn(async (id) => {
      const record = records.find((record) => record.id === id);
      if (!record) throw new ApiError('NOT_FOUND', 404);
      return record;
    }),
    create: vi.fn(async (input) => {
      const record = {
        ...shipment(99),
        ...input,
        organizationId: input.organizationId ?? catalogUser.organizationId,
        description: input.description ?? null,
      };
      records.unshift(record);
      return record;
    }),
    update: vi.fn(async (id, input) => {
      const index = records.findIndex((record) => record.id === id);
      if (index < 0) throw new ApiError('NOT_FOUND', 404);
      const updated = { ...records[index]!, ...input, updatedAt: '2026-02-01T00:00:00Z' };
      records[index] = updated;
      return updated;
    }),
  };
}
export async function renderShipments(
  options: {
    user?: User;
    path?: string;
    service?: ShipmentsService;
    catalogs?: CatalogServices;
    extra?: ReactNode;
  } = {},
) {
  const service = options.service ?? shipmentsService();
  const view = await renderCatalog(
    <ShipmentsContext.Provider value={service}>
      <Routes>
        <Route path="/shipments" element={<ShipmentListContainer />} />
        <Route path="/shipments/new" element={<ShipmentCreateContainer />} />
        <Route path="/shipments/:id" element={<ShipmentDetailContainer />} />
        <Route path="/forbidden" element={<StatusContainer kind="forbidden" />} />
      </Routes>
      {options.extra}
    </ShipmentsContext.Provider>,
    { user: options.user, path: options.path ?? '/shipments', services: options.catalogs },
  );
  return { ...view, service };
}
