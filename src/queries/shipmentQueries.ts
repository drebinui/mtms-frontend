import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useShipmentsService } from '../hooks/useShipmentsService';
import { useSession } from '../hooks/useSession';
import type {
  CreateShipment,
  Shipment,
  ShipmentFilters,
  ShipmentMetadataPatch,
} from '../interfaces/api';
import { privateQueryKey, privateResourceKey } from './queryKeys';
import { usePrivateQueryKey } from './usePrivateQueryKey';

export function useShipments(params: ShipmentFilters | null) {
  const service = useShipmentsService();
  return useQuery({
    ...usePrivateQueryKey('shipments', params?.organizationId, params),
    queryFn: params ? ({ signal }) => service.list(params, signal) : skipToken,
  });
}
export function useShipment(id: string | null, ready = true) {
  const service = useShipmentsService();
  return useQuery({
    ...usePrivateQueryKey('shipments', 'detail', id && ready ? { id } : null),
    queryFn: id ? ({ signal }) => service.get(id, signal) : skipToken,
  });
}
function useShipmentInvalidation() {
  const client = useQueryClient();
  const { manager, user } = useSession();
  return {
    onMutate: () => ({ generation: manager.getGeneration() }),
    onSuccess: (
      shipment: Shipment,
      _input: unknown,
      context: { generation: string | number } | undefined,
    ) => {
      if (!user || !context || context.generation !== manager.getGeneration()) return;
      client.setQueryData(
        privateQueryKey(context.generation, user, 'detail', 'shipments', { id: shipment.id }),
        shipment,
      );
      return client.invalidateQueries({
        queryKey: privateResourceKey(context.generation, user, 'shipments'),
        predicate: (query) => query.queryKey[6] !== 'detail',
      });
    },
  };
}
export function useCreateShipment() {
  const service = useShipmentsService();
  return useMutation({
    mutationFn: (input: CreateShipment) => service.create(input),
    ...useShipmentInvalidation(),
  });
}
export function useUpdateShipment() {
  const service = useShipmentsService();
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ShipmentMetadataPatch }) =>
      service.update(id, input),
    ...useShipmentInvalidation(),
  });
}
