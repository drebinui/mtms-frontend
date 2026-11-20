import type { components, paths } from './generated/schema';

export type User = components['schemas']['User'];
export type ManagedUser = components['schemas']['ManagedUser'];
export type CreateUser = components['schemas']['CreateUser'];
export type UserFilters = NonNullable<paths['/users']['get']['parameters']['query']>;
export type UserList =
  paths['/users']['get']['responses'][200]['content']['application/json']['data'];
export type UserRole = User['role'];
export type LoginInput = paths['/auth/login']['post']['requestBody']['content']['application/json'];
export type SignupInput = components['schemas']['SignupInput'];
export type SessionData =
  paths['/auth/login']['post']['responses'][200]['content']['application/json']['data'];
export type SignupData = components['schemas']['SignupResponse']['data'];
export type ValidationDetail = { path: (string | number)[]; code: string };
export type Location = components['schemas']['Location'];
export type Carrier = components['schemas']['Carrier'];
export type LocationType = components['schemas']['LocationType'];
export type TransportMode = components['schemas']['TransportMode'];
export type CreateLocation = components['schemas']['CreateLocation'];
export type CreateCarrier = components['schemas']['CreateCarrier'];
export type Pagination = components['schemas']['Pagination'];
export type LocationFilters = NonNullable<paths['/locations']['get']['parameters']['query']>;
export type CarrierFilters = NonNullable<paths['/carriers']['get']['parameters']['query']>;
export type LocationList =
  paths['/locations']['get']['responses'][200]['content']['application/json']['data'];
export type CarrierList =
  paths['/carriers']['get']['responses'][200]['content']['application/json']['data'];
export type Shipment = components['schemas']['Shipment'];
export type ShipmentStatus = components['schemas']['ShipmentStatus'];
export type CreateShipment = components['schemas']['CreateShipment'];
export type ShipmentMetadata = Omit<CreateShipment, 'organizationId'>;
export type ShipmentMetadataPatch = Omit<components['schemas']['UpdateShipment'], 'status'>;
export type ShipmentFilters = NonNullable<paths['/shipments']['get']['parameters']['query']>;
export type ShipmentList =
  paths['/shipments']['get']['responses'][200]['content']['application/json']['data'];

export type Leg = components['schemas']['ShipmentLeg'];
export type LegStatus = components['schemas']['LegStatus'];
export type CreateLeg = components['schemas']['CreateShipmentLeg'];
export type LegPatch = Omit<components['schemas']['UpdateShipmentLeg'], 'status'>;
export type LegCommand = components['schemas']['LegEventCommand'];
export type LegFilters = NonNullable<
  paths['/shipments/{shipmentId}/legs']['get']['parameters']['query']
>;
export type LegList =
  paths['/shipments/{shipmentId}/legs']['get']['responses'][200]['content']['application/json']['data'];
export type ShipmentEvent = components['schemas']['ShipmentEvent'];
export type EventType = components['schemas']['ShipmentEventType'];
export type EventFilters = NonNullable<
  paths['/shipments/{id}/events']['get']['parameters']['query']
>;
export type EventList =
  paths['/shipments/{id}/events']['get']['responses'][200]['content']['application/json']['data'];

export interface ApiErrorInfo {
  code: string;
  status: number | null;
  requestId?: string;
  retryAfterSeconds?: number;
  details?: ValidationDetail[];
}
