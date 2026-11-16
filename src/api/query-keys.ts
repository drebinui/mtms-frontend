import type { User } from './types';
export function privateQueryKey(
  generation: string | number,
  user: User,
  scope: string,
  resource: string,
  params: Readonly<Record<string, unknown>> = {},
) {
  return ['private', generation, user.id, user.role, scope, resource, params] as const;
}
