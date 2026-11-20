import { Route, Routes } from 'react-router';
import type { ReactNode } from 'react';
import { vi } from 'vitest';
import { UsersContext } from '../../src/app/usersContext';
import type { ManagedUser, User } from '../../src/interfaces/api';
import type { UsersService } from '../../src/interfaces/users';
import { ApiError } from '../../src/services/apiErrors';
import UsersContainer from '../../src/containers/users/UsersContainer';
import ProfileContainer from '../../src/containers/profile/ProfileContainer';
import { StatusContainer } from '../../src/containers/status/StatusContainer';
import { catalogUser, renderCatalog } from './catalog';
export const admin = { ...catalogUser, role: 'admin' as const };
export const otherOrganization = '33333333-3333-4333-8333-333333333333';
export function managedUser(index = 1, organizationId = admin.organizationId): ManagedUser {
  return {
    id: `99999999-9999-4999-8999-${String(index).padStart(12, '0')}`,
    organizationId,
    email: `person${index}@example.test`,
    firstName: 'Person',
    lastName: String(index),
    role: 'customer',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };
}
export function usersService(actor: User = admin): UsersService {
  const records = [
    ...Array.from({ length: 125 }, (_, i) => managedUser(i + 1)),
    managedUser(200, otherOrganization),
  ];
  let next = 300;
  return {
    list: vi.fn(async ({ page = 1, pageSize = 20, organizationId, role, email }) => {
      if (!['admin', 'super_admin'].includes(actor.role)) throw new ApiError('FORBIDDEN', 403);
      const scope = actor.role === 'super_admin' ? organizationId : actor.organizationId;
      const filtered = records.filter(
        (user) =>
          (!scope || user.organizationId === scope) &&
          (!role || user.role === role) &&
          (!email || user.email === email),
      );
      return {
        users: filtered.slice((page - 1) * pageSize, page * pageSize),
        pagination: {
          page,
          pageSize,
          total: filtered.length,
          totalPages: Math.ceil(filtered.length / pageSize),
        },
      };
    }),
    create: vi.fn(async (input) => {
      const value = {
        ...managedUser(next++, input.organizationId ?? actor.organizationId),
        email: input.email,
        firstName: input.firstName,
        lastName: input.lastName,
        role: input.role,
      };
      records.unshift(value);
      return value;
    }),
  };
}
export async function renderUsers(
  options: { user?: User; path?: string; service?: UsersService; extra?: ReactNode } = {},
) {
  const user = options.user ?? admin;
  const service = options.service ?? usersService(user);
  const view = await renderCatalog(
    <UsersContext.Provider value={service}>
      <Routes>
        <Route path="/users" element={<UsersContainer />} />
        <Route path="/profile" element={<ProfileContainer />} />
        <Route path="/forbidden" element={<StatusContainer kind="forbidden" />} />
      </Routes>
      {options.extra}
    </UsersContext.Provider>,
    { user, path: options.path ?? '/users' },
  );
  return { ...view, service, user };
}
