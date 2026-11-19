import type {
  CreateLeg,
  Leg,
  LegCommand,
  LegFilters,
  LegList,
  LegPatch,
  ShipmentEvent,
  ShipmentStatus,
  LegStatus,
} from './api';
export interface LegsService {
  list(shipmentId: string, filters: LegFilters, signal?: AbortSignal): Promise<LegList>;
  route(shipmentId: string, signal?: AbortSignal): Promise<Leg[]>;
  get(id: string, signal?: AbortSignal): Promise<Leg>;
  create(shipmentId: string, input: CreateLeg): Promise<Leg>;
  update(id: string, input: LegPatch): Promise<Leg>;
  command(id: string, input: LegCommand): Promise<ShipmentEvent>;
}
export type LegFormValues = CreateLeg & Partial<Pick<Leg, 'actualDepartureAt' | 'actualArrivalAt'>>;
export type RouteIssue = 'empty' | 'connection' | 'chronology' | 'sequence';
export type HistoryChange =
  | { kind: 'shipment'; from?: ShipmentStatus; to?: ShipmentStatus }
  | { kind: 'leg'; from?: LegStatus; to?: LegStatus }
  | { kind: 'carrier'; from?: string | null; to?: string | null };
