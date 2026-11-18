import { useSession } from '../hooks/useSession';
import { privateQueryKey } from './queryKeys';

export function usePrivateQueryKey(
  resource: string,
  scope: string | undefined,
  params: Readonly<Record<string, unknown>> | null,
) {
  const { user, status, manager } = useSession();
  const enabled = !!user && !!params && (status === 'authenticated' || status === 'refreshing');
  const generation = enabled ? manager.getGeneration() : -1;
  return {
    enabled,
    queryKey: user
      ? privateQueryKey(
          generation,
          user,
          scope ?? (user.role === 'super_admin' ? 'all' : user.organizationId),
          resource,
          params ?? {},
        )
      : ['private', 'inactive', resource],
  };
}
