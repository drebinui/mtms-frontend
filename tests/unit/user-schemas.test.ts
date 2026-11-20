import axios, { AxiosHeaders } from 'axios';
import { describe, expect, it } from 'vitest';
import {
  companyUserSchema,
  globalUserSchema,
  userFiltersSchema,
} from '../../src/services/userSchemas';
import { createUsersService } from '../../src/services/usersService';
import { navigationFor } from '../../src/shared/navigation/navigation';
import { routes } from '../../src/constants/routes';
const owner = '22222222-2222-4222-8222-222222222222';
const input = {
  email: ' New@Example.Test ',
  firstName: ' Alex ',
  lastName: ' Miller ',
  password: ' Strong password with spaces ',
  role: 'dispatcher' as const,
};
describe('user creation and filters match the backend contract', () => {
  it('normalizes identity fields and preserves every password character', () => {
    expect(companyUserSchema.parse(input)).toEqual({
      ...input,
      email: 'new@example.test',
      firstName: 'Alex',
      lastName: 'Miller',
    });
  });
  it.each([
    { role: 'super_admin' },
    { organizationId: owner },
    { password: '        ' },
    { password: 'short' },
    { password: 'x'.repeat(129) },
    { firstName: ' ' },
    { lastName: 'x'.repeat(101) },
    { email: 'bad' },
    { isActive: true },
  ])('rejects unsupported or invalid company input %o', (change) => {
    expect(companyUserSchema.safeParse({ ...input, ...change }).success).toBe(false);
  });
  it('requires an explicit global creation owner for every role, including super_admin', () => {
    expect(globalUserSchema.safeParse({ ...input, role: 'super_admin' }).success).toBe(false);
    expect(globalUserSchema.safeParse({ ...input, organizationId: '' }).success).toBe(false);
    const uuid = 'AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA';
    expect(
      globalUserSchema.parse({ ...input, organizationId: uuid, role: 'super_admin' })
        .organizationId,
    ).toBe(uuid.toLowerCase());
  });
  it('accepts known filter fields and treats blank optional owner/email as all records', () => {
    expect(userFiltersSchema.parse({ organizationId: '', email: ' ' })).toEqual({
      page: 1,
      pageSize: 20,
      organizationId: undefined,
      email: undefined,
    });
    expect(
      userFiltersSchema.parse({ page: '2', email: ' PERSON@EXAMPLE.TEST ', role: 'super_admin' }),
    ).toMatchObject({ page: 2, email: 'person@example.test', role: 'super_admin' });
    for (const value of [
      { page: '0' },
      { pageSize: '101' },
      { role: 'unknown' },
      { email: 'part' },
      { page: ['1', '2'] },
      { organizationId: 'bad' },
    ])
      expect(userFiltersSchema.safeParse(value).success).toBe(false);
  });
  it('uses GET/POST users envelopes and propagates request cancellation', async () => {
    const http = axios.create();
    const calls: Array<{
      method?: string;
      url?: string;
      params: unknown;
      data: unknown;
      signal: unknown;
    }> = [];
    http.defaults.adapter = async (config) => {
      calls.push({
        method: config.method,
        url: config.url,
        params: config.params,
        data: typeof config.data === 'string' ? JSON.parse(config.data) : config.data,
        signal: config.signal,
      });
      return {
        config,
        status: config.method === 'post' ? 201 : 200,
        statusText: '',
        headers: new AxiosHeaders(),
        data: {
          data:
            config.method === 'post'
              ? { user: { id: 'created' } }
              : { users: [], pagination: { page: 2, pageSize: 20, total: 0, totalPages: 0 } },
        },
      };
    };
    const service = createUsersService(http);
    const signal = new AbortController().signal;
    expect((await service.list({ page: 2 }, signal)).users).toEqual([]);
    expect(await service.create(companyUserSchema.parse(input))).toEqual({ id: 'created' });
    expect(calls[0]).toMatchObject({ method: 'get', url: '/users', params: { page: 2 }, signal });
    expect(calls[1]).toMatchObject({
      method: 'post',
      url: '/users',
      data: companyUserSchema.parse(input),
    });
  });
});
describe('administration navigation', () => {
  it.each(['super_admin', 'admin', 'dispatcher', 'customer'] as const)(
    'shows profile to %s and users only to administrators',
    (role) => {
      const user = {
        id: 'id',
        organizationId: owner,
        email: 'a@example.test',
        firstName: 'A',
        lastName: 'B',
        role,
      };
      const paths = navigationFor(user).map((item) => item.path);
      expect(paths).toContain(routes.profile);
      expect(paths.includes(routes.users)).toBe(role === 'admin' || role === 'super_admin');
    },
  );
});
