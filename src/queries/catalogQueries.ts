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
import { privateQueryKey } from './queryKeys';

function useCatalogKey(resource: CatalogResource, params: LocationFilters | CarrierFilters | null) {
  const { user, status, manager } = useSession();
  const enabled = !!user && !!params && (status === 'authenticated' || status === 'refreshing');
  const generation = enabled ? manager.getGeneration() : -1;
  return {
    enabled,
    queryKey: user
      ? privateQueryKey(
          generation,
          user,
          params?.organizationId ?? (user.role === 'super_admin' ? 'all' : user.organizationId),
          resource,
          params ?? {},
        )
      : ['private', 'inactive', resource],
  };
}
export function useLocations(params: LocationFilters | null) {
  const services = useCatalogServices();
  return useQuery({
    ...useCatalogKey('locations', params),
    queryFn: params ? ({ signal }) => services.locations.list(params, signal) : skipToken,
  });
}
export function useCarriers(params: CarrierFilters | null) {
  const services = useCatalogServices();
  return useQuery({
    ...useCatalogKey('carriers', params),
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
        queryKey: privateQueryKey(context.generation, user, '', resource).slice(0, 6),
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
