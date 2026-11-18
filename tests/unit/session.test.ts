import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/services/apiErrors';
import type { LoginInput, SessionData, User } from '../../src/interfaces/api';
import type { Coordinator, Metadata } from '../../src/interfaces/session';
import { SessionManager } from '../../src/services/sessionService';
import type { AuthApi } from '../../src/interfaces/session';

const firstUser: User = {
  id: '11111111-1111-4111-8111-111111111111',
  organizationId: '22222222-2222-4222-8222-222222222222',
  email: 'first@example.test',
  firstName: 'Alex',
  lastName: 'Miller',
  role: 'admin',
};
const secondUser: User = {
  ...firstUser,
  id: '33333333-3333-4333-8333-333333333333',
  organizationId: '44444444-4444-4444-8444-444444444444',
  email: 'second@example.test',
  role: 'customer',
};
const credentials: LoginInput = { email: firstUser.email, password: ' exact password ' };

function session(user = firstUser, token = 'access-token'): SessionData {
  return { accessToken: token, tokenType: 'Bearer', expiresIn: 900, user };
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

/** Models one origin: independent tabs share metadata and one exclusive lock. */
class SharedOrigin {
  metadata: Metadata = { epoch: 0, blocked: false };
  private tail: Promise<unknown> = Promise.resolve();
  private tabs = new Set<Set<() => void>>();

  tab(): Coordinator {
    const listeners = new Set<() => void>();
    this.tabs.add(listeners);
    return {
      run: <T>(callback: () => Promise<T>): Promise<T> => {
        const result = this.tail.then(callback);
        this.tail = result.catch(() => undefined);
        return result;
      },
      read: () => ({ ...this.metadata }),
      write: (metadata) => {
        this.metadata = { ...metadata };
        for (const tab of this.tabs) {
          if (tab === listeners) continue;
          for (const callback of tab) queueMicrotask(callback);
        }
      },
      subscribe: (callback) => {
        listeners.add(callback);
        return () => listeners.delete(callback);
      },
    };
  }
}

function createApi(overrides: Partial<AuthApi> = {}): AuthApi {
  return {
    login: vi.fn<AuthApi['login']>().mockResolvedValue(session()),
    signup: vi.fn<AuthApi['signup']>().mockResolvedValue(session()),
    refresh: vi.fn<AuthApi['refresh']>().mockResolvedValue(session(firstUser, 'rotated-token')),
    logout: vi.fn<AuthApi['logout']>().mockResolvedValue(undefined),
    me: vi.fn<AuthApi['me']>().mockResolvedValue(firstUser),
    ...overrides,
  };
}

const managers: SessionManager[] = [];
function createManager(api: AuthApi, origin = new SharedOrigin(), now?: () => number) {
  const onReset = vi.fn();
  const manager = new SessionManager({ api, coordinator: origin.tab(), onReset, now });
  managers.push(manager);
  return { manager, onReset, origin };
}

afterEach(() => {
  for (const manager of managers.splice(0)) manager.dispose();
});

describe('SessionManager', () => {
  it('checks current identity once after startup refresh, including repeated bootstrap calls', async () => {
    const rotation = deferred<SessionData>();
    const identity = deferred<User>();
    const api = createApi({
      refresh: vi.fn().mockReturnValue(rotation.promise),
      me: vi.fn().mockReturnValue(identity.promise),
    });
    const { manager } = createManager(api);

    const startup = manager.bootstrap();
    expect(manager.bootstrap()).toBe(startup);
    await vi.waitFor(() => expect(api.refresh).toHaveBeenCalledTimes(1));
    expect(api.me).not.toHaveBeenCalled();

    rotation.resolve(session(firstUser, 'startup-token'));
    await vi.waitFor(() => expect(api.me).toHaveBeenCalledExactlyOnceWith('startup-token'));
    expect(manager.reconcile()).toBe(manager.reconcile());
    expect(manager.bootstrap()).toBe(startup);

    identity.resolve({ ...firstUser, firstName: 'Updated' });
    await startup;
    await manager.bootstrap();

    expect(api.refresh).toHaveBeenCalledTimes(1);
    expect(api.me).toHaveBeenCalledTimes(1);
    expect(manager.getSnapshot().user?.firstName).toBe('Updated');
  });

  it('coalesces overlapping identity checks and allows a new check after completion', async () => {
    const identity = deferred<User>();
    const api = createApi({
      me: vi.fn().mockReturnValueOnce(identity.promise).mockResolvedValue(firstUser),
    });
    const { manager } = createManager(api);
    await manager.login(credentials);
    expect(api.me).not.toHaveBeenCalled();

    const first = manager.reconcile();
    const second = manager.reconcile();
    expect(second).toBe(first);
    await vi.waitFor(() => expect(api.me).toHaveBeenCalledTimes(1));
    identity.resolve(firstUser);
    await Promise.all([first, second]);

    await manager.reconcile();
    expect(api.me).toHaveBeenCalledTimes(2);
  });

  it('does not let an old-account check suppress or release a newer account check', async () => {
    const oldIdentity = deferred<User>();
    const newIdentity = deferred<User>();
    const api = createApi({
      me: vi.fn().mockReturnValueOnce(oldIdentity.promise).mockReturnValue(newIdentity.promise),
    });
    const { manager } = createManager(api);
    await manager.login(credentials);
    const oldCheck = manager.reconcile();
    await vi.waitFor(() => expect(api.me).toHaveBeenCalledTimes(1));

    await manager.logout();
    vi.mocked(api.login).mockResolvedValue(session(secondUser, 'second-account-token'));
    await manager.login({ email: secondUser.email, password: 'other password' });
    const newCheck = manager.reconcile();
    await vi.waitFor(() => expect(api.me).toHaveBeenCalledTimes(2));
    expect(api.me).toHaveBeenLastCalledWith('second-account-token');

    oldIdentity.resolve(firstUser);
    await oldCheck;
    expect(manager.reconcile()).toBe(newCheck);
    expect(api.me).toHaveBeenCalledTimes(2);

    newIdentity.resolve({ ...secondUser, firstName: 'Updated' });
    await newCheck;
    expect(manager.getSnapshot().user).toEqual({ ...secondUser, firstName: 'Updated' });
  });

  it('keeps credentials and tokens out of public snapshots and cross-tab metadata', async () => {
    const api = createApi();
    const { manager, origin } = createManager(api);

    await manager.login(credentials);

    expect(api.login).toHaveBeenCalledWith(credentials);
    expect(manager.getSnapshot()).toMatchObject({ status: 'authenticated', user: firstUser });
    expect(await manager.getAccessToken()).toBe('access-token');
    expect(JSON.stringify(manager.getSnapshot())).not.toContain('access-token');
    expect(JSON.stringify(origin.metadata)).not.toContain('access-token');
    expect(JSON.stringify(origin.metadata)).not.toContain(credentials.password);
    expect(origin.metadata.inFlight).toBeUndefined();
  });

  it('coalesces a burst of 401 refreshes in one tab and reuses the replacement token', async () => {
    const rotation = deferred<SessionData>();
    const api = createApi({ refresh: vi.fn().mockReturnValue(rotation.promise) });
    const { manager } = createManager(api);
    await manager.login(credentials);

    const requests = Array.from({ length: 8 }, () => manager.refreshAfter401('access-token'));
    await vi.waitFor(() => expect(api.refresh).toHaveBeenCalledTimes(1));
    rotation.resolve(session(firstUser, 'replacement-token'));

    expect(await Promise.all(requests)).toEqual(Array(8).fill('replacement-token'));
    expect(await manager.refreshAfter401('access-token')).toBe('replacement-token');
    expect(api.refresh).toHaveBeenCalledTimes(1);
  });

  it('serializes startup rotation in two tabs sharing the same cookie', async () => {
    const origin = new SharedOrigin();
    let active = 0;
    let maxActive = 0;
    let nextToken = 0;
    const refresh = vi.fn(async () => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      active -= 1;
      return session(firstUser, `rotation-${++nextToken}`);
    });
    const first = createManager(createApi({ refresh }), origin).manager;
    const second = createManager(createApi({ refresh }), origin).manager;

    await Promise.all([first.bootstrap(), second.bootstrap()]);

    expect(maxActive).toBe(1);
    expect(first.getSnapshot()).toMatchObject({ status: 'authenticated', user: firstUser });
    expect(second.getSnapshot()).toMatchObject({ status: 'authenticated', user: firstUser });
    expect(origin.metadata.inFlight).toBeUndefined();
    expect(origin.metadata.blocked).toBe(false);
  });

  it('refreshes expired access tokens through the shared coordinator', async () => {
    let clock = 100_000;
    const api = createApi();
    const { manager } = createManager(api, undefined, () => clock);
    await manager.login(credentials);

    clock += 901_000;

    expect(await manager.getAccessToken()).toBe('rotated-token');
    expect(api.refresh).toHaveBeenCalledTimes(1);
  });

  it('does not resurrect a session when refresh completes after logout starts', async () => {
    const rotation = deferred<SessionData>();
    const api = createApi({ refresh: vi.fn().mockReturnValue(rotation.promise) });
    const { manager, onReset } = createManager(api);
    await manager.login(credentials);
    const resetCount = onReset.mock.calls.length;
    const refresh = manager.refreshAfter401('access-token');
    // Attach a rejection handler before logout invalidates the pending refresh.
    const settledRefresh = refresh.then(
      () => undefined,
      () => undefined,
    );
    await vi.waitFor(() => expect(api.refresh).toHaveBeenCalledTimes(1));

    const logout = manager.logout();
    rotation.resolve(session(firstUser, 'late-token'));
    await Promise.all([logout, settledRefresh]);

    expect(api.logout).toHaveBeenCalledTimes(1);
    expect(manager.getSnapshot().user).toBeNull();
    expect(manager.getSnapshot().status).toBe('anonymous');
    expect(onReset.mock.calls.length).toBeGreaterThan(resetCount);
    await expect(manager.getAccessToken()).rejects.toBeDefined();
  });

  it('revokes a known issued session when logout was queued during login', async () => {
    const signingIn = deferred<SessionData>();
    const api = createApi({ login: vi.fn().mockReturnValue(signingIn.promise) });
    const { manager, origin } = createManager(api);
    const login = manager.login(credentials);
    await vi.waitFor(() => expect(api.login).toHaveBeenCalledTimes(1));
    const logout = manager.logout();

    signingIn.resolve(session(firstUser, 'issued-before-logout'));
    await Promise.all([login, logout]);

    expect(api.logout).toHaveBeenCalledTimes(1);
    expect(origin.metadata.inFlight).toBeUndefined();
    expect(origin.metadata.blocked).toBe(true);
    expect(manager.getSnapshot()).toMatchObject({ status: 'anonymous', user: null });
    await expect(manager.getAccessToken()).rejects.toBeDefined();
  });

  it('does not apply delayed old-account identity after a new account logs in', async () => {
    const oldIdentity = deferred<User>();
    const api = createApi({ me: vi.fn().mockReturnValue(oldIdentity.promise) });
    const { manager } = createManager(api);
    await manager.login(credentials);
    const reconcile = manager.reconcile();
    await vi.waitFor(() => expect(api.me).toHaveBeenCalledTimes(1));

    await manager.logout();
    vi.mocked(api.login).mockResolvedValue(session(secondUser, 'second-account-token'));
    await manager.login({ email: secondUser.email, password: 'other password' });
    oldIdentity.resolve(firstUser);
    await reconcile;

    expect(manager.getSnapshot()).toMatchObject({ status: 'authenticated', user: secondUser });
    expect(await manager.getAccessToken()).toBe('second-account-token');
  });

  it('does not let a delayed old-account 401 sign out a newer account', async () => {
    const oldIdentity = deferred<User>();
    const api = createApi({ me: vi.fn().mockReturnValue(oldIdentity.promise) });
    const { manager } = createManager(api);
    await manager.login(credentials);
    const reconcile = manager.reconcile();
    await vi.waitFor(() => expect(api.me).toHaveBeenCalledTimes(1));

    await manager.logout();
    vi.mocked(api.login).mockResolvedValue(session(secondUser, 'second-account-token'));
    await manager.login({ email: secondUser.email, password: 'other password' });
    oldIdentity.reject(new ApiError('UNAUTHENTICATED', 401));
    await reconcile;

    expect(manager.getSnapshot()).toMatchObject({ status: 'authenticated', user: secondUser });
    expect(await manager.getAccessToken()).toBe('second-account-token');
  });

  it('does not apply old identity after a persisted logout whose notification was missed', async () => {
    const oldIdentity = deferred<User>();
    const api = createApi({ me: vi.fn().mockReturnValue(oldIdentity.promise) });
    const { manager, origin } = createManager(api);
    await manager.login(credentials);
    const reconcile = manager.reconcile();
    await vi.waitFor(() => expect(api.me).toHaveBeenCalledTimes(1));

    origin.metadata = { epoch: origin.metadata.epoch + 1, blocked: true };
    oldIdentity.resolve({ ...firstUser, firstName: 'Stale response' });
    await reconcile;

    expect(manager.getSnapshot().user).toBeNull();
    expect(manager.getSnapshot().status).not.toBe('authenticated');
  });

  it('clears private state across tabs on logout and prevents silent reload restore', async () => {
    const origin = new SharedOrigin();
    const firstApi = createApi();
    const secondApi = createApi();
    const first = createManager(firstApi, origin).manager;
    await first.login(credentials);
    const { manager: second, onReset } = createManager(secondApi, origin);
    await second.bootstrap();
    const resetCount = onReset.mock.calls.length;

    await first.logout();
    await vi.waitFor(() => expect(second.getSnapshot().user).toBeNull());
    const reloadApi = createApi();
    const reloaded = createManager(reloadApi, origin).manager;
    await reloaded.bootstrap();

    expect(second.getSnapshot().status).not.toBe('authenticated');
    expect(onReset.mock.calls.length).toBeGreaterThan(resetCount);
    expect(reloadApi.refresh).not.toHaveBeenCalled();
    expect(reloaded.getSnapshot().user).toBeNull();
  });

  it('detects a persisted cross-tab session boundary even when its notification was missed', async () => {
    const origin = new SharedOrigin();
    const { manager, onReset } = createManager(createApi(), origin);
    await manager.login(credentials);
    const generation = manager.getGeneration();
    const resetCount = onReset.mock.calls.length;

    // A background tab can miss BroadcastChannel/storage events; reads must fence it.
    origin.metadata = { epoch: origin.metadata.epoch + 1, blocked: true };

    expect(manager.getGeneration()).not.toBe(generation);
    expect(manager.getSnapshot().user).toBeNull();
    expect(onReset.mock.calls.length).toBeGreaterThan(resetCount);
    await expect(manager.getAccessToken()).rejects.toBeDefined();
  });

  it('does not report failed server logout as confirmed or restore it after reload', async () => {
    const origin = new SharedOrigin();
    const api = createApi({ logout: vi.fn().mockRejectedValue(new ApiError('NETWORK_ERROR')) });
    const { manager } = createManager(api, origin);
    await manager.login(credentials);

    await manager.logout();
    const reloadApi = createApi();
    const reloaded = createManager(reloadApi, origin).manager;
    await reloaded.bootstrap();

    expect(manager.getSnapshot()).toMatchObject({
      status: 'signedOutPendingRevocation',
      user: null,
    });
    expect(origin.metadata.blocked).toBe(true);
    expect(reloadApi.refresh).not.toHaveBeenCalled();
    expect(reloaded.getSnapshot().user).toBeNull();
  });

  it('blocks another rotation after an unknown network outcome, including after reload', async () => {
    const origin = new SharedOrigin();
    const api = createApi({ refresh: vi.fn().mockRejectedValue(new ApiError('NETWORK_ERROR')) });
    const { manager } = createManager(api, origin);

    await manager.bootstrap();
    await manager.retrySession();
    const reloadApi = createApi();
    const reloaded = createManager(reloadApi, origin).manager;
    await reloaded.bootstrap();

    expect(api.refresh).toHaveBeenCalledTimes(1);
    expect(origin.metadata.inFlight).toBeDefined();
    expect(manager.getSnapshot().status).toBe('unavailable');
    expect(reloadApi.refresh).not.toHaveBeenCalled();
    expect(reloaded.getSnapshot().user).toBeNull();
  });

  it('fails closed on an orphaned operation marker before contacting the auth API', async () => {
    const origin = new SharedOrigin();
    origin.metadata = { epoch: 4, blocked: true, inFlight: 'previous-tab-operation' };
    const api = createApi();
    const { manager } = createManager(api, origin);

    await manager.bootstrap();
    await manager.login(credentials);

    expect(api.refresh).not.toHaveBeenCalled();
    expect(api.login).not.toHaveBeenCalled();
    expect(manager.getSnapshot().user).toBeNull();
    expect(manager.getSnapshot().status).toBe('unavailable');
  });

  it('does not restore queued old identity while logout waits for the auth lock', async () => {
    const origin = new SharedOrigin();
    const api = createApi({
      me: vi.fn().mockResolvedValue({ ...firstUser, role: 'dispatcher' }),
    });
    const { manager } = createManager(api, origin);
    await manager.login(credentials);
    const release = deferred<void>();
    let lockAcquired = false;
    const holdingLock = origin.tab().run(async () => {
      lockAcquired = true;
      await release.promise;
    });
    await vi.waitFor(() => expect(lockAcquired).toBe(true));
    const reconcile = manager.reconcile();
    await vi.waitFor(() => expect(api.me).toHaveBeenCalledTimes(1));
    const statuses: string[] = [];
    const unsubscribe = manager.subscribe(() => statuses.push(manager.getSnapshot().status));

    const logout = manager.logout();
    release.resolve(undefined);
    await Promise.all([holdingLock, reconcile, logout]);
    unsubscribe();

    expect(statuses).toContain('loggingOut');
    expect(statuses).not.toContain('authenticated');
    expect(manager.getSnapshot()).toMatchObject({ status: 'anonymous', user: null });
  });

  it('reconciles current backend role and resets protected data at a permission boundary', async () => {
    const demoted = { ...firstUser, role: 'dispatcher' as const };
    const api = createApi({ me: vi.fn().mockResolvedValue(demoted) });
    const { manager, onReset } = createManager(api);
    await manager.login(credentials);
    const resetCount = onReset.mock.calls.length;
    const generation = manager.getGeneration();

    await manager.reconcile();

    expect(manager.getSnapshot().user?.role).toBe('dispatcher');
    expect(manager.getGeneration()).not.toBe(generation);
    expect(onReset.mock.calls.length).toBeGreaterThan(resetCount);
  });

  it('rejects revoked refresh credentials and clears identity rather than retrying indefinitely', async () => {
    const api = createApi({
      refresh: vi.fn().mockRejectedValue(new ApiError('UNAUTHENTICATED', 401)),
    });
    const { manager } = createManager(api);

    await manager.bootstrap();

    expect(api.refresh).toHaveBeenCalledTimes(1);
    expect(api.me).not.toHaveBeenCalled();
    expect(manager.getSnapshot()).toMatchObject({ status: 'anonymous', user: null });
    await expect(manager.getAccessToken()).rejects.toBeDefined();
    expect(api.refresh).toHaveBeenCalledTimes(1);
  });
  it('clears identity and protected data if coordination storage becomes denied mid-session', async () => {
    const origin = new SharedOrigin();
    const coordinator = origin.tab();
    const api = createApi();
    const onReset = vi.fn();
    const manager = new SessionManager({ api, coordinator, onReset });
    managers.push(manager);
    await manager.login(credentials);
    const resets = onReset.mock.calls.length;
    vi.spyOn(coordinator, 'read').mockImplementation(() => {
      throw new ApiError('CAPABILITY_UNAVAILABLE');
    });

    await expect(manager.reconcile()).resolves.toBeUndefined();

    expect(manager.getSnapshot()).toMatchObject({
      status: 'unavailable',
      user: null,
      error: { code: 'CAPABILITY_UNAVAILABLE' },
    });
    expect(onReset.mock.calls.length).toBeGreaterThan(resets);
    expect(api.refresh).not.toHaveBeenCalled();
    await expect(manager.getAccessToken()).rejects.toMatchObject({
      code: 'CAPABILITY_UNAVAILABLE',
    });
  });
  it('does not equate missing or duplicate refresh cookies with confirmed logout revocation', async () => {
    const api = createApi({
      logout: vi.fn().mockRejectedValue(new ApiError('UNAUTHENTICATED', 401)),
    });
    const { manager, origin } = createManager(api);
    await manager.login(credentials);
    await manager.logout();
    expect(manager.getSnapshot()).toMatchObject({
      status: 'signedOutPendingRevocation',
      user: null,
      error: { code: 'REVOCATION_UNCONFIRMED' },
    });
    expect(origin.metadata.blocked).toBe(true);
    expect(origin.metadata.inFlight).toBeUndefined();
  });
  it('waits for marker commit before sending credentials without letting old request fences cancel the login', async () => {
    const origin = new SharedOrigin();
    const base = origin.tab();
    const commit = deferred<void>();
    const coordinator: Coordinator = {
      ...base,
      write: async (value) => {
        await commit.promise;
        base.write(value);
      },
    };
    const api = createApi();
    const manager = new SessionManager({ api, coordinator, onReset: vi.fn() });
    managers.push(manager);
    const login = manager.login(credentials);
    await Promise.resolve();
    expect(api.login).not.toHaveBeenCalled();
    manager.getGeneration();
    await manager.reconcile();
    await expect(manager.getAccessToken()).rejects.toMatchObject({ code: 'SESSION_CHANGED' });
    commit.resolve(undefined);
    await login;
    expect(api.login).toHaveBeenCalledTimes(1);
    expect(manager.getSnapshot()).toMatchObject({ status: 'authenticated', user: firstUser });
  });
});
