import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLegsService } from '../hooks/useLegsService';
import { useShipmentsService } from '../hooks/useShipmentsService';
import { useSession } from '../hooks/useSession';
import { usePrivateQueryKey } from './usePrivateQueryKey';
import { privateQueryKey, privateResourceKey } from './queryKeys';
import type {
  CreateLeg,
  EventFilters,
  Leg,
  LegCommand,
  LegFilters,
  LegPatch,
  Shipment,
  ShipmentStatus,
} from '../interfaces/api';
export function useLegs(shipmentId: string, params: LegFilters | null) {
  const service = useLegsService();
  return useQuery({
    ...usePrivateQueryKey('legs', shipmentId, params ? { view: 'list', ...params } : null),
    queryFn: params ? ({ signal }) => service.list(shipmentId, params, signal) : skipToken,
  });
}
export function useCompleteRoute(shipmentId: string) {
  const service = useLegsService();
  return useQuery({
    ...usePrivateQueryKey('legs', shipmentId, { view: 'route' }),
    queryFn: ({ signal }) => service.route(shipmentId, signal),
  });
}
export function useLeg(id: string | null) {
  const service = useLegsService();
  return useQuery({
    ...usePrivateQueryKey('legs', 'detail', id ? { id } : null),
    queryFn: id ? ({ signal }) => service.get(id, signal) : skipToken,
  });
}
export function useShipmentEvents(id: string, params: EventFilters | null) {
  const service = useShipmentsService();
  return useQuery({
    ...usePrivateQueryKey('events', id, params),
    queryFn: params ? ({ signal }) => service.events(id, params, signal) : skipToken,
  });
}
function useOperationsInvalidation(shipmentId: string) {
  const client = useQueryClient();
  const { user, manager } = useSession();
  return {
    onMutate: () => ({ generation: manager.getGeneration() }),
    complete: async (
      context: { generation: number } | undefined,
      leg?: Leg,
      shipment?: Shipment,
      legId?: string,
    ) => {
      if (!user || !context || context.generation !== manager.getGeneration()) return;
      const key = (scope: string, resource: string, params = {}) =>
        privateQueryKey(context.generation, user, scope, resource, params);
      if (leg) client.setQueryData(key('detail', 'legs', { id: leg.id }), leg);
      if (shipment) client.setQueryData(key('detail', 'shipments', { id: shipment.id }), shipment);
      await Promise.all([
        client.invalidateQueries({
          queryKey: [...privateResourceKey(context.generation, user, 'legs'), shipmentId],
        }),
        client.invalidateQueries({
          queryKey: [...privateResourceKey(context.generation, user, 'events'), shipmentId],
        }),
        client.invalidateQueries({
          queryKey: privateResourceKey(context.generation, user, 'shipments'),
          predicate: (query) => query.queryKey[6] !== 'detail',
        }),
        ...(!shipment
          ? [
              client.invalidateQueries({
                queryKey: key('detail', 'shipments', { id: shipmentId }),
                exact: true,
              }),
            ]
          : []),
        ...(legId
          ? [
              client.invalidateQueries({
                queryKey: key('detail', 'legs', { id: legId }),
                exact: true,
              }),
            ]
          : []),
      ]);
    },
  };
}
export function useCreateLeg(shipmentId: string) {
  const service = useLegsService();
  const invalidation = useOperationsInvalidation(shipmentId);
  return useMutation({
    mutationFn: (input: CreateLeg) => service.create(shipmentId, input),
    onMutate: invalidation.onMutate,
    onSuccess: (leg, _input, context) => invalidation.complete(context, leg),
  });
}
export function useUpdateLeg(shipmentId: string) {
  const service = useLegsService();
  const invalidation = useOperationsInvalidation(shipmentId);
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: LegPatch }) => service.update(id, input),
    onMutate: invalidation.onMutate,
    onSuccess: (leg, _input, context) => invalidation.complete(context, leg),
  });
}
export function useLegCommand(shipmentId: string) {
  const service = useLegsService();
  const invalidation = useOperationsInvalidation(shipmentId);
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: LegCommand }) => service.command(id, input),
    onMutate: invalidation.onMutate,
    onSuccess: (_event, input, context) =>
      invalidation.complete(context, undefined, undefined, input.id),
  });
}
export function useShipmentTransition(shipmentId: string) {
  const service = useShipmentsService();
  const invalidation = useOperationsInvalidation(shipmentId);
  return useMutation({
    mutationFn: (status: ShipmentStatus) => service.transition(shipmentId, status),
    onMutate: invalidation.onMutate,
    onSuccess: (shipment, _status, context) => invalidation.complete(context, undefined, shipment),
  });
}
