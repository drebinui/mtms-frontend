import type { User } from '../interfaces/api';
export function privateResourceKey(generation: string | number, user: User, resource: string) {
  return ['private', generation, user.id, user.role, user.organizationId, resource] as const;
}
export function privateQueryKey(
  generation: string | number,
  user: User,
  scope: string,
  resource: string,
  params: Readonly<Record<string, unknown>> = {},
) {
  return [...privateResourceKey(generation, user, resource), scope, params] as const;
}
