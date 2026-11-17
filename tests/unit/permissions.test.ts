import { describe, expect, it } from 'vitest';
import { capabilitiesFor, hasRole } from '../../src/shared/permissions/index';

type User = NonNullable<Parameters<typeof capabilitiesFor>[0]>;
const user = (role: User['role']): User => ({
  id: '11111111-1111-4111-8111-111111111111',
  organizationId: '22222222-2222-4222-8222-222222222222',
  email: 'person@example.com',
  firstName: 'Test',
  lastName: 'Person',
  role,
});

describe('role-aware interface capabilities', () => {
  it.each([
    ['super_admin', true, true, true, true],
    ['admin', true, true, true, false],
    ['dispatcher', true, true, false, false],
    ['customer', false, false, false, false],
  ] as const)('%s exposes only supported actions', (role, shipments, references, users, global) => {
    expect(capabilitiesFor(user(role))).toEqual({
      canManageShipments: shipments,
      canManageReferences: references,
      canManageUsers: users,
      isGlobalAdmin: global,
    });
  });

  it('has no privileged capabilities before identity is established', () => {
    expect(capabilitiesFor(null)).toEqual({
      canManageShipments: false,
      canManageReferences: false,
      canManageUsers: false,
      isGlobalAdmin: false,
    });
    expect(hasRole(null, ['admin', 'super_admin'])).toBe(false);
  });

  it('does not confuse company administration with global scope', () => {
    expect(hasRole(user('admin'), ['super_admin'])).toBe(false);
    expect(hasRole(user('admin'), ['admin', 'super_admin'])).toBe(true);
    expect(capabilitiesFor(user('admin')).isGlobalAdmin).toBe(false);
  });
});
