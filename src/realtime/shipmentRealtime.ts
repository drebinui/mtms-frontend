import { z } from 'zod';
import { realtimeTiming, shipmentNotifications } from '../constants/realtime';
import type {
  RealtimeOptions,
  RealtimeSnapshot,
  ShipmentNotification,
  ShipmentSocket,
  ShipmentSync,
} from '../interfaces/realtime';
const shipmentPayload = z
  .object({ shipmentId: z.uuid().toLowerCase(), occurredAt: z.iso.datetime({ offset: true }) })
  .strict();
const legPayload = shipmentPayload.extend({ legId: z.uuid().toLowerCase() });
const acknowledgement = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true), data: z.object({ shipmentId: z.uuid().toLowerCase() }) }),
  z.object({ ok: z.literal(false), error: z.object({ code: z.string() }) }),
]);
type Timer = ReturnType<typeof setTimeout>;
interface Connection {
  shipmentId: string;
  generation: number;
  token?: string;
  socket?: ShipmentSocket;
  acknowledged: boolean;
  syncing: boolean;
  pending: { snapshot: boolean; events: Set<ShipmentNotification>; legIds: Set<string> };
  batchTimer?: Timer;
  deadline?: Timer;
}
function emptyChanges(): Connection['pending'] {
  return { snapshot: false, events: new Set(), legIds: new Set() };
}
/** One connection for the open shipment; every async callback is fenced by connection and session. */
export class ShipmentRealtime {
  private state: RealtimeSnapshot = { shipmentId: null, status: 'idle', canRead: false };
  private listeners = new Set<() => void>();
  private target: string | null = null;
  private owner = 0;
  private generation?: number;
  private started = false;
  private unsubscribe?: () => void;
  private connection: Connection | null = null;
  private retryTimer?: Timer;
  private retryDelay: number = realtimeTiming.retry;
  private paused = false;
  private recovering = false;
  private recoveryVersion = 0;
  private forcedRefreshUsed = false;
  constructor(private readonly options: RealtimeOptions) {}
  getSnapshot = () => this.state;
  subscribe = (callback: () => void) => {
    this.listeners.add(callback);
    return () => {
      this.listeners.delete(callback);
    };
  };
  start = () => {
    if (this.started) return;
    this.started = true;
    this.unsubscribe = this.options.session.subscribe(this.sessionChanged);
    this.sessionChanged();
  };
  stop = () => {
    this.started = false;
    this.unsubscribe?.();
    this.unsubscribe = undefined;
    this.release();
    this.set('idle', false);
  };
  watch = (shipmentId: string) => {
    const owner = ++this.owner;
    this.release();
    this.target = shipmentId;
    this.paused = false;
    this.forcedRefreshUsed = false;
    this.set('connecting', false);
    this.open();
    return () => {
      if (owner === this.owner) {
        this.target = null;
        this.release();
        this.set('idle', false);
      }
    };
  };
  retry = () => {
    this.release();
    this.paused = false;
    this.forcedRefreshUsed = false;
    this.retryDelay = realtimeTiming.retry;
    this.open();
  };
  private set(status: RealtimeSnapshot['status'], canRead = this.state.canRead) {
    const next = { shipmentId: this.target, status, canRead };
    if (
      next.shipmentId === this.state.shipmentId &&
      next.status === this.state.status &&
      next.canRead === this.state.canRead
    )
      return;
    this.state = next;
    for (const callback of this.listeners) callback();
  }
  private eligible() {
    const value = this.options.session.getSnapshot();
    return (
      this.started &&
      !!this.target &&
      !!value.user &&
      (value.status === 'authenticated' || value.status === 'refreshing')
    );
  }
  private current(connection: Connection) {
    if (this.connection !== connection || !this.eligible()) return false;
    try {
      return connection.generation === this.options.session.getGeneration();
    } catch {
      return false;
    }
  }
  private closeConnection() {
    const previous = this.connection;
    this.connection = null;
    if (!previous) return;
    clearTimeout(previous.batchTimer);
    clearTimeout(previous.deadline);
    if (previous.socket) {
      // A callback is required by the backend; disconnect also guarantees room cleanup.
      if (previous.acknowledged)
        previous.socket
          .timeout(realtimeTiming.acknowledge)
          .emit('shipment:unsubscribe', { shipmentId: previous.shipmentId }, () => {});
      previous.socket.removeAllListeners();
      previous.socket.auth = {};
      previous.socket.disconnect();
    }
  }
  private release() {
    clearTimeout(this.retryTimer);
    this.retryTimer = undefined;
    this.recoveryVersion++;
    this.recovering = false;
    this.closeConnection();
  }
  private sessionChanged = () => {
    if (!this.eligible()) {
      this.release();
      this.paused = false;
      this.forcedRefreshUsed = false;
      this.set('idle', false);
      return;
    }
    let generation: number;
    try {
      generation = this.options.session.getGeneration();
    } catch {
      return;
    }
    const current = this.connection;
    if (this.generation !== generation) {
      this.generation = generation;
      this.release();
      this.paused = false;
      this.forcedRefreshUsed = false;
      this.set('connecting', false);
      this.open();
      return;
    }
    if (current && current.generation !== generation) {
      this.release();
      this.paused = false;
      this.forcedRefreshUsed = false;
      this.set('connecting', false);
      this.open();
      return;
    }
    if (!current) {
      this.open();
      return;
    }
    if (!current.token || this.options.session.getSnapshot().status !== 'authenticated') return;
    // A same-principal HTTP refresh changes the token without changing the generation.
    void this.options.session
      .getAccessToken()
      .then((token) => {
        if (this.current(current) && current.token !== token) {
          this.closeConnection();
          this.open();
        }
      })
      .catch(() => {
        if (this.current(current)) this.fail(current);
      });
  };
  private open() {
    if (
      !this.eligible() ||
      this.connection ||
      this.retryTimer ||
      this.recovering ||
      this.paused ||
      !this.target
    )
      return;
    let generation: number;
    try {
      generation = this.options.session.getGeneration();
    } catch {
      return;
    }
    if (this.generation !== generation) {
      this.generation = generation;
      this.set('connecting', false);
    }
    const connection: Connection = {
      shipmentId: this.target,
      generation,
      acknowledged: false,
      syncing: false,
      pending: emptyChanges(),
    };
    this.connection = connection;
    this.set('connecting');
    connection.deadline = setTimeout(() => {
      if (this.current(connection)) this.set('offline', true);
    }, realtimeTiming.connect);
    void this.options.session
      .getAccessToken()
      .then((token) => {
        if (!this.current(connection)) return;
        connection.token = token;
        const socket = this.options.createSocket(token);
        connection.socket = socket;
        socket.on('connect', () => this.connected(connection));
        socket.on('disconnect', () => {
          if (this.current(connection)) this.fail(connection);
        });
        socket.on('connect_error', (error) => {
          if (!this.current(connection)) return;
          const code =
            error && typeof error === 'object' && 'data' in error
              ? z.object({ code: z.string() }).safeParse(error.data).data?.code
              : undefined;
          if (code === 'UNAUTHENTICATED') this.reauthenticate(connection);
          else this.fail(connection, code !== 'FORBIDDEN' && code !== 'NOT_FOUND');
        });
        for (const event of shipmentNotifications)
          socket.on(event, (payload) => this.notification(connection, event, payload));
        socket.connect();
      })
      .catch(() => {
        if (this.current(connection)) this.fail(connection);
      });
  }
  private connected(connection: Connection) {
    if (!this.current(connection)) return;
    clearTimeout(connection.deadline);
    this.set('subscribing');
    connection
      .socket!.timeout(realtimeTiming.acknowledge)
      .emit('shipment:subscribe', { shipmentId: connection.shipmentId }, (error, result) => {
        if (!this.current(connection)) return;
        const reply = acknowledgement.safeParse(result);
        if (error || !reply.success) {
          this.fail(connection);
          return;
        }
        if (!reply.data.ok) {
          if (reply.data.error.code === 'UNAUTHENTICATED') this.reauthenticate(connection);
          else
            this.fail(
              connection,
              !['NOT_FOUND', 'FORBIDDEN', 'VALIDATION_ERROR', 'TOO_MANY_REQUESTS'].includes(
                reply.data.error.code,
              ),
            );
          return;
        }
        if (reply.data.data.shipmentId !== connection.shipmentId) {
          this.fail(connection, false);
          return;
        }
        connection.acknowledged = true;
        this.forcedRefreshUsed = false;
        this.retryDelay = realtimeTiming.retry;
        connection.pending.snapshot = true;
        this.set('syncing', true);
        this.flush(connection);
      });
  }
  private reauthenticate(connection: Connection) {
    if (!this.current(connection)) return;
    if (this.forcedRefreshUsed) {
      this.fail(connection, false);
      return;
    }
    this.forcedRefreshUsed = true;
    const token = connection.token;
    this.closeConnection();
    this.recovering = true;
    const version = ++this.recoveryVersion;
    this.set('offline', true);
    void this.options.session
      .refreshAfter401(token)
      .then(() => {
        if (version !== this.recoveryVersion) return;
        this.recovering = false;
        this.open();
      })
      .catch(() => {
        if (version !== this.recoveryVersion) return;
        this.recovering = false;
        this.paused = true;
        this.set('offline', true);
      });
  }
  private fail(connection: Connection, retry = true) {
    if (!this.current(connection)) return;
    this.closeConnection();
    this.set('offline', true);
    this.paused = !retry;
    if (retry) {
      this.retryTimer = setTimeout(() => {
        this.retryTimer = undefined;
        this.open();
      }, this.retryDelay);
      this.retryDelay = Math.min(this.retryDelay * 2, realtimeTiming.maxRetry);
    }
  }
  private notification(connection: Connection, event: ShipmentNotification, value: unknown) {
    if (!this.current(connection) || !connection.acknowledged) return;
    const parsed = (event.startsWith('leg:') ? legPayload : shipmentPayload).safeParse(value);
    if (!parsed.success || parsed.data.shipmentId !== connection.shipmentId) return;
    connection.pending.events.add(event);
    if (
      'legId' in parsed.data &&
      typeof parsed.data.legId === 'string' &&
      !connection.pending.snapshot
    ) {
      connection.pending.legIds.add(parsed.data.legId);
      if (connection.pending.legIds.size > realtimeTiming.maxLegIds) {
        connection.pending.snapshot = true;
        connection.pending.legIds.clear();
      }
    }
    this.schedule(connection);
  }
  private schedule(connection: Connection) {
    if (connection.syncing || connection.batchTimer) return;
    connection.batchTimer = setTimeout(() => {
      connection.batchTimer = undefined;
      this.flush(connection);
    }, realtimeTiming.coalesce);
  }
  private flush(connection: Connection) {
    if (!this.current(connection) || connection.syncing) return;
    const pending = connection.pending;
    if (!pending.snapshot && !pending.events.size) return;
    const changes: ShipmentSync = {
      snapshot: pending.snapshot,
      events: [...pending.events],
      legIds: [...pending.legIds],
    };
    connection.pending = emptyChanges();
    connection.syncing = true;
    this.set('syncing', true);
    void this.options
      .synchronize(connection.shipmentId, changes, connection.generation)
      .then(() => {
        if (
          this.current(connection) &&
          !connection.pending.events.size &&
          !connection.pending.snapshot
        )
          this.set('live', true);
      })
      .catch(() => {
        if (this.current(connection)) this.set('offline', true);
      })
      .finally(() => {
        connection.syncing = false;
        if (
          this.current(connection) &&
          (connection.pending.snapshot || connection.pending.events.size)
        )
          this.schedule(connection);
      });
  }
}
