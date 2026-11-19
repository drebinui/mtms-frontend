import type { Leg, Shipment } from '../interfaces/api';
import type { RouteIssue } from '../interfaces/operations';
export function routeIssue(
  shipment: Pick<Shipment, 'originLocationId' | 'destinationLocationId'>,
  legs: readonly Leg[],
): RouteIssue | null {
  if (new Set(legs.map((leg) => leg.sequence)).size !== legs.length) return 'sequence';
  const route = legs
    .filter((leg) => leg.status !== 'CANCELLED')
    .slice()
    .sort((a, b) => a.sequence - b.sequence);
  if (!route.length) return 'empty';
  let destination = shipment.originLocationId;
  let latest: number | null = null;
  for (const leg of route) {
    if (leg.originLocationId !== destination) return 'connection';
    for (const time of [leg.plannedDepartureAt, leg.plannedArrivalAt])
      if (time) {
        const instant = Date.parse(time);
        if (!Number.isFinite(instant) || (latest !== null && instant < latest)) return 'chronology';
        latest = instant;
      }
    destination = leg.destinationLocationId;
  }
  return destination === shipment.destinationLocationId ? null : 'connection';
}
export function canCompleteShipment(legs: readonly Leg[]) {
  const active = legs.filter((leg) => leg.status !== 'CANCELLED');
  return active.length > 0 && active.every((leg) => leg.status === 'COMPLETED');
}
