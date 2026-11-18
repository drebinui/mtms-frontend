import type { User } from '../interfaces/api';
export function privateQueryKey(
  generation: string | number,
  user: User,
  scope: string,
  resource: string,
  params: Readonly<Record<string, unknown>> = {},
) {
  return [
    'private',
    generation,
    user.id,
    user.role,
    user.organizationId,
    resource,
    scope,
    params,
  ] as const;
}
