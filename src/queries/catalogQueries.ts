import { skipToken, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../hooks/useSession';
import { useCatalogServices } from '../hooks/useCatalogServices';
import type {
  CarrierFilters,
  CreateCarrier,
  CreateLocation,
  LocationFilters,
} from '../interfaces/api';
import type { CatalogResource } from '../interfaces/catalog';
import { privateResourceKey } from './queryKeys';
import { usePrivateQueryKey } from './usePrivateQueryKey';
export function useLocations(params: LocationFilters | null) {
  const services = useCatalogServices();
  return useQuery({
    ...usePrivateQueryKey('locations', params?.organizationId, params),
    queryFn: params ? ({ signal }) => services.locations.list(params, signal) : skipToken,
  });
}
export function useCarriers(params: CarrierFilters | null) {
  const services = useCatalogServices();
  return useQuery({
    ...usePrivateQueryKey('carriers', params?.organizationId, params),
    queryFn: params ? ({ signal }) => services.carriers.list(params, signal) : skipToken,
  });
}
function useCatalogInvalidation(resource: CatalogResource) {
  const client = useQueryClient();
  const { user, manager } = useSession();
  return {
    onMutate: () => ({ generation: manager.getGeneration() }),
    onSuccess: (
      _data: unknown,
      _variables: unknown,
      context: { generation: string | number } | undefined,
    ) => {
      if (!user || !context || context.generation !== manager.getGeneration()) return;
      return client.invalidateQueries({
        queryKey: privateResourceKey(context.generation, user, resource),
      });
    },
  };
}
export function useCreateLocation() {
  const services = useCatalogServices();
  return useMutation({
    mutationFn: (input: CreateLocation) => services.locations.create(input),
    ...useCatalogInvalidation('locations'),
  });
}
export function useCreateCarrier() {
  const services = useCatalogServices();
  return useMutation({
    mutationFn: (input: CreateCarrier) => services.carriers.create(input),
    ...useCatalogInvalidation('carriers'),
  });
}
