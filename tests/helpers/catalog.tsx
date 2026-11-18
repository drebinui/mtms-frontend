import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { I18nextProvider } from 'react-i18next';
import { MemoryRouter, useLocation } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import { afterEach, vi } from 'vitest';
import { CatalogContext } from '../../src/app/catalogContext';
import { SessionContext } from '../../src/app/sessionContext';
import type { Carrier, Location, SessionData, User } from '../../src/interfaces/api';
import type { CatalogServices } from '../../src/interfaces/catalog';
import type { Metadata } from '../../src/interfaces/session';
import { SessionManager } from '../../src/services/sessionService';
import { createQueryClient } from '../../src/queries/queryClient';
import i18n from '../../src/shared/i18n/index';

export const catalogUser: User = {
  id: '11111111-1111-4111-8111-111111111111',
  organizationId: '22222222-2222-4222-8222-222222222222',
  email: 'dispatcher@example.test',
  firstName: 'Alex',
  lastName: 'Miller',
  role: 'dispatcher',
};
export function location(
  index: number,
  organizationId: string | null = catalogUser.organizationId,
): Location {
  return {
    id: `55555555-5555-4555-8555-${String(index).padStart(12, '0')}`,
    organizationId,
    name: `Location ${index}`,
    type: 'CITY',
    countryCode: 'DE',
    city: 'Berlin',
    latitude: 52,
    longitude: 13,
    iataCode: null,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };
}
export function carrier(
  index: number,
  organizationId: string | null = catalogUser.organizationId,
): Carrier {
  return {
    id: `66666666-6666-4666-8666-${String(index).padStart(12, '0')}`,
    organizationId,
    name: `Carrier ${index}`,
    transportMode: 'ROAD',
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
  };
}
export function catalogServices(): CatalogServices {
  const locations = Array.from({ length: 125 }, (_, i) => location(i + 1));
  const carriers = Array.from({ length: 125 }, (_, i) => carrier(i + 1));
  return {
    locations: {
      list: vi.fn(async ({ page = 1, pageSize = 20 }) => ({
        locations: locations.slice((page - 1) * pageSize, page * pageSize),
        pagination: {
          page,
          pageSize,
          total: locations.length,
          totalPages: Math.ceil(locations.length / pageSize),
        },
      })),
      create: vi.fn(async (input) => ({ ...location(126), ...input })),
    },
    carriers: {
      list: vi.fn(async ({ page = 1, pageSize = 20 }) => ({
        carriers: carriers.slice((page - 1) * pageSize, page * pageSize),
        pagination: {
          page,
          pageSize,
          total: carriers.length,
          totalPages: Math.ceil(carriers.length / pageSize),
        },
      })),
      create: vi.fn(async (input) => ({ ...carrier(126), ...input })),
    },
  };
}
const cleanupTasks: Array<() => void> = [];
afterEach(() => {
  for (const cleanup of cleanupTasks.splice(0)) cleanup();
});
// eslint-disable-next-line react-refresh/only-export-components -- This router probe belongs to the test render helper.
function UrlProbe() {
  const location = useLocation();
  return (
    <output data-testid="url">
      {location.pathname}
      {location.search}
    </output>
  );
}
export async function renderCatalog(
  children: ReactNode,
  options: { user?: User; path?: string; services?: CatalogServices } = {},
) {
  const user = options.user ?? catalogUser;
  let metadata: Metadata = { epoch: 0, blocked: false };
  const client = createQueryClient();
  const data: SessionData = {
    accessToken: 'synthetic-token',
    tokenType: 'Bearer',
    expiresIn: 900,
    user,
  };
  const manager = new SessionManager({
    api: {
      login: vi.fn(async () => data),
      signup: vi.fn(async () => data),
      refresh: vi.fn(async () => data),
      logout: vi.fn(async () => undefined),
      me: vi.fn(async () => user),
    },
    coordinator: {
      run: (callback) => callback(),
      read: () => ({ ...metadata }),
      write: (value) => {
        metadata = value;
      },
      subscribe: () => () => undefined,
    },
    onReset: () => {
      void client.cancelQueries();
      client.clear();
    },
  });
  await manager.login({ email: user.email, password: 'synthetic password' });
  const services = options.services ?? catalogServices();
  const view = render(
    <MemoryRouter initialEntries={[options.path ?? '/locations']}>
      <I18nextProvider i18n={i18n}>
        <QueryClientProvider client={client}>
          <CatalogContext.Provider value={services}>
            <SessionContext.Provider value={manager}>
              {children}
              <UrlProbe />
            </SessionContext.Provider>
          </CatalogContext.Provider>
        </QueryClientProvider>
      </I18nextProvider>
    </MemoryRouter>,
  );
  cleanupTasks.push(() => {
    manager.dispose();
    client.clear();
  });
  return { ...view, services, client, manager };
}
