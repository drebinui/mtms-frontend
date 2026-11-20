import { skipToken, useQuery, useQueryClient } from '@tanstack/react-query';
import { useUsersService } from '../hooks/useUsersService';
import { useSession } from '../hooks/useSession';
import { capabilitiesFor } from '../shared/permissions';
import { privateResourceKey } from './queryKeys';
import { usePrivateQueryKey } from './usePrivateQueryKey';
import { userSchemaFor } from '../services/userSchemas';
import { ApiError } from '../services/apiErrors';
import type { CreateUser, UserFilters } from '../interfaces/api';
export function useUsers(filters: UserFilters | null) {
  const service = useUsersService();
  const { user } = useSession();
  const params = capabilitiesFor(user).canManageUsers ? filters : null;
  return useQuery({
    ...usePrivateQueryKey('users', params?.organizationId, params),
    queryFn: params ? ({ signal }) => service.list(params, signal) : skipToken,
  });
}
/** Passwords stay in the transient form/request, never in Query's mutation variables. */
export function useCreateUser() {
  const service = useUsersService();
  const client = useQueryClient();
  const { manager, user: actor } = useSession();
  const openedGeneration = actor ? manager.getGeneration() : -1;
  return async (input: CreateUser) => {
    const generation = manager.getGeneration();
    const user = manager.getSnapshot().user;
    if (
      generation !== openedGeneration ||
      !actor ||
      !user ||
      actor.id !== user.id ||
      actor.role !== user.role ||
      actor.organizationId !== user.organizationId
    )
      throw new ApiError('SESSION_CHANGED');
    const capabilities = capabilitiesFor(user);
    if (!user || !capabilities.canManageUsers) throw new ApiError('FORBIDDEN', 403);
    const values = userSchemaFor(capabilities.isGlobalAdmin).parse(input);
    const created = await service.create(values);
    if (generation === manager.getGeneration())
      await client.invalidateQueries({ queryKey: privateResourceKey(generation, user, 'users') });
    return created;
  };
}
