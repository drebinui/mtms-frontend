import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RealtimeSession, ShipmentSocket, ShipmentSync } from '../../src/interfaces/realtime';
import type { SessionSnapshot } from '../../src/interfaces/session';
import { ShipmentRealtime } from '../../src/realtime/shipmentRealtime';
import { realtimeTiming } from '../../src/constants/realtime';
const id = '77777777-7777-4777-8777-000000000001';
const other = '77777777-7777-4777-8777-000000000002';
const legId = '88888888-8888-4888-8888-000000000001';
const user = {
  id: '11111111-1111-4111-8111-111111111111',
  organizationId: '22222222-2222-4222-8222-222222222222',
  role: 'dispatcher' as const,
  email: 'test@example.test',
  firstName: 'Test',
  lastName: 'Operator',
};
class SocketFake implements ShipmentSocket {
  auth: unknown;
  handlers = new Map<string, (data?: unknown) => void>();
  commands: Array<{
    event: string;
    id: string;
    reply: (error: unknown, result?: unknown) => void;
  }> = [];
  closed = false;
  connected = false;
  constructor(token: string) {
    this.auth = { accessToken: token };
  }
  on(event: string, callback: (value?: unknown) => void) {
    this.handlers.set(event, callback);
  }
  removeAllListeners() {
    this.handlers.clear();
  }
  connect = vi.fn(() => {});
  disconnect = vi.fn(() => {
    this.closed = true;
    this.connected = false;
  });
  timeout() {
    return {
      emit: (
        event: string,
        payload: { shipmentId: string },
        reply: (error: unknown, result?: unknown) => void,
      ) => {
        this.commands.push({ event, id: payload.shipmentId, reply });
      },
    };
  }
  fire(event: string, value?: unknown) {
    if (event === 'connect') this.connected = true;
    this.handlers.get(event)?.(value);
  }
  ack(idOverride = this.commands[0]!.id) {
    this.commands[0]!.reply(null, { ok: true, data: { shipmentId: idOverride } });
  }
}
function setup() {
  let generation = 1;
  let token = 'first';
  let snapshot: SessionSnapshot = { status: 'authenticated', user, error: null };
  const listeners = new Set<() => void>();
  const emit = () => {
    for (const callback of listeners) callback();
  };
  const session: RealtimeSession = {
    getSnapshot: () => snapshot,
    getGeneration: () => generation,
    subscribe: (fn) => {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    getAccessToken: vi.fn(async () => token),
    refreshAfter401: vi.fn(async () => {
      token = 'renewed';
      emit();
      return token;
    }),
  };
  const sockets: SocketFake[] = [];
  const synchronize = vi.fn(async (_id: string, _batch: ShipmentSync, _generation: number) => {});
  const realtime = new ShipmentRealtime({
    session,
    synchronize,
    createSocket: (token) => {
      expect(sockets.filter((s) => !s.closed)).toHaveLength(0);
      const socket = new SocketFake(token);
      sockets.push(socket);
      return socket;
    },
  });
  realtime.start();
  const leave = realtime.watch(id);
  return {
    realtime,
    session,
    synchronize,
    sockets,
    leave,
    rotate: () => {
      token = 'rotated';
      emit();
    },
    logout: () => {
      generation++;
      snapshot = { status: 'anonymous', user: null, error: null };
      emit();
    },
    nextPrincipal: () => {
      generation++;
      token = 'other-account';
      snapshot = { ...snapshot, user: { ...user, role: 'customer' } };
      emit();
    },
  };
}
const controllers: ShipmentRealtime[] = [];
const ready = async () => {
  await Promise.resolve();
  await Promise.resolve();
  await Promise.resolve();
};
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  for (const c of controllers.splice(0)) c.stop();
  vi.useRealTimers();
});
function start() {
  const value = setup();
  controllers.push(value.realtime);
  return value;
}
function notification(shipmentId = id) {
  return { shipmentId, occurredAt: '2026-11-19T00:00:00Z' };
}
describe('shipment socket lifecycle', () => {
  it('registers before connecting, waits for matching acknowledgement, then resynchronizes REST', async () => {
    const s = start();
    await ready();
    const socket = s.sockets[0]!;
    expect(socket.handlers.has('leg:updated')).toBe(true);
    expect(socket.connect).toHaveBeenCalledOnce();
    expect(s.realtime.getSnapshot().canRead).toBe(false);
    socket.fire('connect');
    expect(socket.commands[0]).toMatchObject({ event: 'shipment:subscribe', id });
    expect(s.synchronize).not.toHaveBeenCalled();
    socket.ack();
    await ready();
    expect(s.synchronize).toHaveBeenCalledExactlyOnceWith(
      id,
      { snapshot: true, events: [], legIds: [] },
      1,
    );
    expect(s.realtime.getSnapshot()).toMatchObject({ status: 'live', canRead: true });
  });
  it('coalesces paired notifications without treating their timestamp as a version', async () => {
    const s = start();
    await ready();
    const socket = s.sockets[0]!;
    socket.fire('connect');
    socket.ack();
    await ready();
    s.synchronize.mockClear();
    socket.fire('leg:updated', { ...notification(), legId });
    socket.fire('leg:status_changed', { ...notification(), legId });
    socket.fire('shipment:updated', notification());
    socket.fire('shipment:status_changed', notification());
    expect(s.synchronize).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(realtimeTiming.coalesce);
    expect(s.synchronize).toHaveBeenCalledTimes(1);
    expect(s.synchronize.mock.calls[0]![1]).toEqual({
      snapshot: false,
      events: ['leg:updated', 'leg:status_changed', 'shipment:updated', 'shipment:status_changed'],
      legIds: [legId],
    });
    socket.fire('shipment:updated', { ...notification(), occurredAt: '2020-01-01T00:00:00Z' });
    await vi.advanceTimersByTimeAsync(realtimeTiming.coalesce);
    expect(s.synchronize).toHaveBeenCalledTimes(2);
  });
  it('ignores foreign/malformed/unacknowledged messages and mismatched acknowledgements', async () => {
    const s = start();
    await ready();
    const socket = s.sockets[0]!;
    socket.fire('shipment:updated', notification());
    socket.fire('connect');
    socket.ack(other);
    await ready();
    expect(s.synchronize).not.toHaveBeenCalled();
    expect(s.realtime.getSnapshot()).toMatchObject({ status: 'offline', canRead: true });
    await vi.advanceTimersByTimeAsync(60000);
    expect(s.sockets).toHaveLength(1);
    s.realtime.retry();
    await ready();
    const next = s.sockets[1]!;
    next.fire('connect');
    next.ack();
    await ready();
    s.synchronize.mockClear();
    next.fire('shipment:updated', notification(other));
    next.fire('leg:updated', notification());
    next.fire('shipment:updated', { ...notification(), occurredAt: 'bad' });
    await vi.advanceTimersByTimeAsync(1000);
    expect(s.synchronize).not.toHaveBeenCalled();
  });
  it('reconnects with a full REST resync and bounded backoff when transport fails', async () => {
    const s = start();
    await ready();
    const first = s.sockets[0]!;
    first.fire('connect');
    first.ack();
    await ready();
    first.fire('disconnect', 'transport close');
    expect(s.realtime.getSnapshot()).toMatchObject({ status: 'offline', canRead: true });
    expect(first.auth).toEqual({});
    await vi.advanceTimersByTimeAsync(1000);
    const second = s.sockets[1]!;
    second.fire('connect');
    second.ack();
    await ready();
    expect(s.synchronize).toHaveBeenCalledTimes(2);
    expect(s.realtime.getSnapshot().status).toBe('live');
  });
  it('reauthenticates the connection when an HTTP refresh rotates the same principal token', async () => {
    const s = start();
    await ready();
    const first = s.sockets[0]!;
    first.fire('connect');
    first.ack();
    await ready();
    s.rotate();
    await ready();
    expect(first.closed).toBe(true);
    expect(s.sockets[1]!.auth).toEqual({ accessToken: 'rotated' });
    expect(s.session.refreshAfter401).not.toHaveBeenCalled();
    s.sockets[1]!.fire('connect');
    s.sockets[1]!.ack();
    await ready();
    expect(s.synchronize).toHaveBeenCalledTimes(2);
  });
  it('uses coordinated refresh after authentication rejection and caps repeated failures', async () => {
    const s = start();
    await ready();
    s.sockets[0]!.fire('connect_error', { data: { code: 'UNAUTHENTICATED' } });
    await ready();
    await ready();
    expect(s.session.refreshAfter401).toHaveBeenCalledExactlyOnceWith('first');
    expect(s.sockets).toHaveLength(2);
    s.sockets[1]!.fire('connect_error', { data: { code: 'UNAUTHENTICATED' } });
    await vi.advanceTimersByTimeAsync(60000);
    expect(s.session.refreshAfter401).toHaveBeenCalledTimes(1);
    expect(s.sockets).toHaveLength(2);
    expect(s.realtime.getSnapshot().status).toBe('offline');
  });
  it('allows REST if connecting or acknowledging fails, without logging the user out', async () => {
    const s = start();
    await ready();
    await vi.advanceTimersByTimeAsync(realtimeTiming.connect);
    expect(s.realtime.getSnapshot().canRead).toBe(true);
    expect(s.session.getSnapshot().status).toBe('authenticated');
    const socket = s.sockets[0]!;
    socket.fire('connect');
    socket.commands[0]!.reply(new Error('timeout'));
    expect(s.realtime.getSnapshot().status).toBe('offline');
  });
  it.each(['NOT_FOUND', 'FORBIDDEN'])(
    'keeps %s subscriptions in REST fallback until explicit retry',
    async (code) => {
      const s = start();
      await ready();
      const socket = s.sockets[0]!;
      socket.fire('connect');
      socket.commands[0]!.reply(null, { ok: false, error: { code } });
      await vi.advanceTimersByTimeAsync(60000);
      expect(s.sockets).toHaveLength(1);
      expect(s.session.refreshAfter401).not.toHaveBeenCalled();
    },
  );
  it('unsubscribes and rejects old acknowledgements, timers and in-flight callbacks after navigation', async () => {
    const s = start();
    await ready();
    const first = s.sockets[0]!;
    first.fire('connect');
    first.ack();
    await ready();
    first.fire('leg:updated', { ...notification(), legId });
    const oldHandler = first.handlers.get('leg:updated')!;
    s.leave();
    s.realtime.watch(other);
    await ready();
    first.ack();
    oldHandler({ ...notification(), legId });
    await vi.advanceTimersByTimeAsync(1000);
    expect(first.commands[1]).toMatchObject({ event: 'shipment:unsubscribe', id });
    expect(first.closed).toBe(true);
    expect(s.synchronize).toHaveBeenCalledTimes(1);
    s.sockets[1]!.fire('connect');
    s.sockets[1]!.ack();
    await ready();
    expect(s.synchronize.mock.calls[1]![0]).toBe(other);
  });
  it('fences pending credentials and notifications on logout, account/role changes and stop/start', async () => {
    const s = start();
    await ready();
    const first = s.sockets[0]!;
    first.fire('connect');
    first.ack();
    await ready();
    first.fire('shipment:updated', notification());
    s.nextPrincipal();
    await ready();
    await vi.advanceTimersByTimeAsync(200);
    expect(s.synchronize).toHaveBeenCalledTimes(1);
    expect(first.closed).toBe(true);
    expect(s.realtime.getSnapshot().canRead).toBe(false);
    s.logout();
    expect(s.sockets[1]!.closed).toBe(true);
    s.realtime.stop();
    s.realtime.start();
    await vi.advanceTimersByTimeAsync(60000);
    expect(s.sockets).toHaveLength(2);
  });
  it('retains notifications arriving during REST refetch without overlapping refetches', async () => {
    const s = start();
    await ready();
    let finish!: () => void;
    s.synchronize.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    );
    const socket = s.sockets[0]!;
    socket.fire('connect');
    socket.ack();
    socket.fire('leg:updated', { ...notification(), legId });
    await vi.advanceTimersByTimeAsync(300);
    expect(s.synchronize).toHaveBeenCalledTimes(1);
    finish();
    await vi.advanceTimersByTimeAsync(100);
    expect(s.synchronize).toHaveBeenCalledTimes(2);
  });
});

describe('realtime and HTTP share the session refresh coordinator', () => {
  it('refreshes once when socket expiry and an HTTP token request coincide', async () => {
    const { SessionManager } = await import('../../src/services/sessionService');
    let metadata = { epoch: 0, blocked: false };
    let finish!: (value: import('../../src/interfaces/api').SessionData) => void;
    const data = {
      accessToken: 'short',
      tokenType: 'Bearer' as const,
      expiresIn: 900 as const,
      user,
    };
    const api = {
      login: vi.fn(async () => data),
      signup: vi.fn(async () => data),
      logout: vi.fn(async () => {}),
      me: vi.fn(async () => user),
      refresh: vi.fn(
        () =>
          new Promise<import('../../src/interfaces/api').SessionData>((resolve) => {
            finish = resolve;
          }),
      ),
    };
    const manager = new SessionManager({
      api,
      coordinator: {
        read: () => metadata,
        write: (next) => {
          metadata = next;
        },
        run: (fn) => fn(),
        subscribe: () => () => {},
      },
      onReset: () => {},
    });
    await manager.login({ email: user.email, password: 'synthetic password' });
    const sockets: SocketFake[] = [];
    const realtime = new ShipmentRealtime({
      session: manager,
      createSocket: (token) => {
        const socket = new SocketFake(token);
        sockets.push(socket);
        return socket;
      },
      synchronize: async () => {},
    });
    controllers.push(realtime);
    realtime.start();
    realtime.watch(id);
    await vi.waitFor(() => expect(sockets).toHaveLength(1));
    sockets[0]!.fire('connect');
    sockets[0]!.ack();
    await ready();
    await vi.advanceTimersByTimeAsync(901000);
    const http = manager.getAccessToken();
    sockets[0]!.fire('disconnect', 'io server disconnect');
    await vi.advanceTimersByTimeAsync(1000);
    expect(api.refresh).toHaveBeenCalledOnce();
    finish({ ...data, accessToken: 'renewed', expiresIn: 900 });
    await http;
    await vi.waitFor(() => expect(sockets).toHaveLength(2));
    expect(sockets[1]!.auth).toEqual({ accessToken: 'renewed' });
    expect(api.refresh).toHaveBeenCalledTimes(1);
    expect(api.me).not.toHaveBeenCalled();
    realtime.stop();
    manager.dispose();
  });
});
