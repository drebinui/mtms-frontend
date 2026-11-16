import type { User } from '../api/types';
export const navigation = [
  { path: '/', label: 'workspace', roles: ['super_admin', 'admin', 'dispatcher', 'customer'] },
] as const;
export function navigationFor(user: User | null) {
  return user
    ? navigation.filter(({ roles }) => (roles as readonly User['role'][]).includes(user.role))
    : [];
}
