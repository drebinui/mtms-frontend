import {
  AxiosError,
  AxiosHeaders,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { describe, expect, it, vi } from 'vitest';
import { createAuthApi } from '../../src/services/authService';
import { ApiError } from '../../src/services/apiErrors';
import { createHttpClient } from '../../src/services/apiService';

import { createPublicHttp } from '../../src/services/apiService';

function response(
  config: InternalAxiosRequestConfig,
  status = 200,
  data: unknown = {},
): AxiosResponse {
  return { config, status, statusText: '', data, headers: new AxiosHeaders() };
}
function httpFailure(config: InternalAxiosRequestConfig, status: number, code = 'UNAUTHENTICATED') {
  return new AxiosError(
    'Request failed',
    'ERR_BAD_REQUEST',
    config,
    undefined,
    response(config, status, { error: { code, message: 'Safe server message' } }),
  );
}
function transport() {
  let generation = 0;
  let token = 'old-access-token';
  return {
    getAccessToken: vi.fn(async () => token),
    getGeneration: () => generation,
    refreshAfter401: vi.fn(async () => {
      token = 'new-access-token';
      return token;
    }),
    nextAccount: () => {
      generation += 1;
      token = 'other-account-token';
    },
  };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

describe('authenticated HTTP transport', () => {
  it('does not request session reconciliation after a forbidden business action', async () => {
    const session = { ...transport(), reconcile: vi.fn() };
    const http = createHttpClient(session);
    http.defaults.adapter = async (config) => {
      throw httpFailure(config, 403, 'FORBIDDEN');
    };
    await expect(http.post('/locations', {})).rejects.toMatchObject({
      code: 'FORBIDDEN',
      status: 403,
    });
    expect(session.reconcile).not.toHaveBeenCalled();
    expect(session.refreshAfter401).not.toHaveBeenCalled();
  });
  it('sends the in-memory bearer header and cookies without putting credentials in the URL', async () => {
    const session = transport();
    const http = createHttpClient(session);
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) =>
      response(config, 200, { data: { ok: true } }),
    );
    http.defaults.adapter = adapter;
    const abort = new AbortController();

    const result = await http.get('/users/me', { signal: abort.signal });

    expect(result.data).toEqual({ data: { ok: true } });
    expect(adapter).toHaveBeenCalledTimes(1);
    const config = adapter.mock.calls[0][0];
    expect(config.headers.get('Authorization')).toBe('Bearer old-access-token');
    expect(config.withCredentials).toBe(true);
    expect(config.signal).toBe(abort.signal);
    expect(config.baseURL).toBe('/api/v1');
    expect(config.url).toBe('/users/me');
    expect(config.params).toBeUndefined();
  });

  it('replays one definitive 401 with the replacement token', async () => {
    const session = transport();
    const http = createHttpClient(session);
    const headers: unknown[] = [];
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      headers.push(config.headers.get('Authorization'));
      if (headers.length === 1) throw httpFailure(config, 401);
      return response(config, 200, { data: { ok: true } });
    });
    http.defaults.adapter = adapter;

    await http.get('/users/me');

    expect(session.refreshAfter401).toHaveBeenCalledExactlyOnceWith('old-access-token');
    expect(adapter).toHaveBeenCalledTimes(2);
    expect(headers).toEqual(['Bearer old-access-token', 'Bearer new-access-token']);
  });

  it('does not recursively refresh if the replay is also unauthorized', async () => {
    const session = transport();
    const http = createHttpClient(session);
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      throw httpFailure(config, 401);
    });
    http.defaults.adapter = adapter;

    await expect(http.get('/users/me')).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHENTICATED',
    });

    expect(adapter).toHaveBeenCalledTimes(2);
    expect(session.refreshAfter401).toHaveBeenCalledTimes(1);
  });

  it('does not retry a mutation after an ambiguous network failure', async () => {
    const session = transport();
    const http = createHttpClient(session);
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError('Connection lost', 'ERR_NETWORK', config);
    });
    http.defaults.adapter = adapter;

    await expect(
      http.post('/shipments', { referenceNumber: 'saved-or-unknown' }),
    ).rejects.toMatchObject({ status: null, code: 'NETWORK_ERROR' });

    expect(adapter).toHaveBeenCalledTimes(1);
    expect(session.refreshAfter401).not.toHaveBeenCalled();
  });

  it.each([
    [403, 'FORBIDDEN'],
    [404, 'NOT_FOUND'],
    [409, 'CONFLICT'],
    [422, 'BUSINESS_RULE_VIOLATION'],
    [429, 'TOO_MANY_REQUESTS'],
    [503, 'SERVICE_UNAVAILABLE'],
  ])('does not refresh or replay a mutation after %s', async (status, code) => {
    const session = transport();
    const http = createHttpClient(session);
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      throw httpFailure(config, status, code);
    });
    http.defaults.adapter = adapter;

    await expect(http.post('/shipments', {})).rejects.toMatchObject({ status, code });

    expect(adapter).toHaveBeenCalledTimes(1);
    expect(session.refreshAfter401).not.toHaveBeenCalled();
  });

  it('rejects a late successful response after an account generation changes', async () => {
    const session = transport();
    const http = createHttpClient(session);
    const pending = deferred<AxiosResponse>();
    const adapter = vi.fn((_config: InternalAxiosRequestConfig) => pending.promise);
    http.defaults.adapter = adapter;
    const request = http.get('/users/me');
    const rejected = expect(request).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
    await vi.waitFor(() => expect(adapter).toHaveBeenCalledTimes(1));

    session.nextAccount();
    pending.resolve(response(adapter.mock.calls[0][0], 200, { data: { private: 'old account' } }));

    await rejected;
    expect(session.refreshAfter401).not.toHaveBeenCalled();
  });

  it('does not use a stale 401 to refresh a newly logged-in account', async () => {
    const session = transport();
    const http = createHttpClient(session);
    const pending = deferred<AxiosResponse>();
    const adapter = vi.fn((_config: InternalAxiosRequestConfig) => pending.promise);
    http.defaults.adapter = adapter;
    const request = http.get('/users/me');
    const rejected = expect(request).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
    await vi.waitFor(() => expect(adapter).toHaveBeenCalledTimes(1));

    session.nextAccount();
    pending.reject(httpFailure(adapter.mock.calls[0][0], 401));

    await rejected;
    expect(session.refreshAfter401).not.toHaveBeenCalled();
    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it('does not send an old action with a new account token after token acquisition waits', async () => {
    const session = transport();
    const token = deferred<string>();
    session.getAccessToken.mockReturnValue(token.promise);
    const http = createHttpClient(session);
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => response(config));
    http.defaults.adapter = adapter;
    const request = http.post('/shipments', { referenceNumber: 'old-account-action' });
    const rejected = expect(request).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
    await vi.waitFor(() => expect(session.getAccessToken).toHaveBeenCalledTimes(1));

    session.nextAccount();
    token.resolve('other-account-token');

    await rejected;
    expect(adapter).not.toHaveBeenCalled();
    expect(session.refreshAfter401).not.toHaveBeenCalled();
  });

  it('does not replay an old-account request when account changes during refresh', async () => {
    const session = transport();
    session.refreshAfter401.mockImplementation(async () => {
      session.nextAccount();
      return 'other-account-token';
    });
    const http = createHttpClient(session);
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      throw httpFailure(config, 401);
    });
    http.defaults.adapter = adapter;

    await expect(http.get('/users/me')).rejects.toMatchObject({ code: 'SESSION_CHANGED' });

    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it('does not start auth renewal for a cancelled request', async () => {
    const session = transport();
    const http = createHttpClient(session);
    const abort = new AbortController();
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      abort.abort();
      throw httpFailure(config, 401);
    });
    http.defaults.adapter = adapter;

    await expect(http.get('/users/me', { signal: abort.signal })).rejects.toBeDefined();

    expect(session.refreshAfter401).not.toHaveBeenCalled();
    expect(adapter).toHaveBeenCalledTimes(1);
  });
});

describe('public auth HTTP transport', () => {
  it('sends JSON empty objects for refresh/logout and accepts an empty 204 response', async () => {
    const http = createPublicHttp();
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) =>
      response(
        config,
        config.url === '/auth/logout' ? 204 : 200,
        config.url === '/auth/logout' ? '' : { data: { accessToken: 'fresh-token' } },
      ),
    );
    http.defaults.adapter = adapter;
    const api = createAuthApi(http);

    await api.refresh();
    await expect(api.logout()).resolves.toBeUndefined();

    expect(adapter.mock.calls.map(([config]) => config.data)).toEqual(['{}', '{}']);
    for (const [config] of adapter.mock.calls) {
      expect(config.headers.get('Authorization')).toBeUndefined();
      expect(config.headers.get('Content-Type')).toBe('application/json');
      expect(config.withCredentials).toBe(true);
    }
  });

  it('does not refresh recursively after failed login', async () => {
    const http = createPublicHttp();
    const adapter = vi.fn(async (config: InternalAxiosRequestConfig) => {
      throw httpFailure(config, 401);
    });
    http.defaults.adapter = adapter;

    await expect(
      createAuthApi(http).login({ email: 'person@example.test', password: 'unchanged' }),
    ).rejects.toBeInstanceOf(ApiError);

    expect(adapter).toHaveBeenCalledTimes(1);
  });
});
