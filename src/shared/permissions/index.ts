import type { User } from '../../interfaces/api';

export function hasRole(user: User | null, roles: readonly User['role'][]): boolean {
  return user !== null && roles.includes(user.role);
}

export function capabilitiesFor(user: User | null) {
  const operational = hasRole(user, ['super_admin', 'admin', 'dispatcher']);
  return {
    canManageShipments: operational,
    canManageReferences: operational,
    canManageUsers: hasRole(user, ['super_admin', 'admin']),
    isGlobalAdmin: hasRole(user, ['super_admin']),
  };
}
