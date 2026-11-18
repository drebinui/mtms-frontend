import { TOKEN_EXPIRY_BUFFER_MS } from '../constants/session';
import { ApiError, normalizeApiError } from './apiErrors';
import type { LoginInput, SessionData, SignupInput, User } from '../interfaces/api';
import type { Coordinator, Metadata } from '../interfaces/session';
import type { AuthApi, SessionSnapshot } from '../interfaces/session';

interface Options {
  api: AuthApi;
  coordinator: Coordinator;
  onReset: () => void;
  now?: () => number;
}

export class SessionManager {
  private snapshot: SessionSnapshot = { status: 'bootstrapping', user: null, error: null };
  private accessToken: string | null = null;
  private expiresAt = 0;
  private generation = 0;
  private epoch = -1;
  private blocked = false;
  private listeners = new Set<() => void>();
  private refreshPromise: Promise<void> | null = null;
  private bootstrapPromise: Promise<void> | null = null;
  private reconcilePromise: Promise<void> | null = null;
  private pendingActions = 0;
  private get actionPending(): boolean {
    return this.pendingActions > 0;
  }
  private readonly now: () => number;
  private readonly unsubscribe: () => void;
  private disposed = false;

  constructor(private readonly options: Options) {
    this.now = options.now ?? Date.now;
    this.unsubscribe = options.coordinator.subscribe(() => this.synchronize());
  }
  getSnapshot = (): SessionSnapshot => this.snapshot;
  getGeneration = (): number => {
    if (this.actionPending) return this.generation;
    const metadata = this.readMetadata();
    if (metadata.epoch !== this.epoch || metadata.blocked !== this.blocked) this.synchronize();
    return this.generation;
  };
  subscribe = (callback: () => void): (() => void) => {
    this.listeners.add(callback);
    return () => this.listeners.delete(callback);
  };
  private readMetadata(): Metadata {
    try {
      return this.options.coordinator.read();
    } catch {
      this.clear();
      const error = new ApiError('CAPABILITY_UNAVAILABLE');
      this.set({ status: 'unavailable', user: null, error });
      throw error;
    }
  }
  private set(snapshot: SessionSnapshot): void {
    this.snapshot = snapshot;
    this.listeners.forEach((callback) => callback());
  }
  private clear(): void {
    this.reconcilePromise = null;
    this.accessToken = null;
    this.expiresAt = 0;
    this.generation++;
    this.options.onReset();
  }
  private valid(): boolean {
    return !!this.accessToken && this.expiresAt > this.now() + TOKEN_EXPIRY_BUFFER_MS;
  }
  private matches(generation: number, epoch: number): boolean {
    return !this.disposed && generation === this.generation && epoch === this.readMetadata().epoch;
  }
  private operationId(): string {
    return crypto.randomUUID();
  }
  private establish(data: SessionData): void {
    const previous = this.snapshot.user;
    if (
      previous &&
      (previous.id !== data.user.id ||
        previous.role !== data.user.role ||
        previous.organizationId !== data.user.organizationId)
    )
      this.clear();
    this.accessToken = data.accessToken;
    this.expiresAt = this.now() + data.expiresIn * 1000;
    this.set({ status: 'authenticated', user: data.user, error: null });
  }
  private async remember(metadata: Metadata): Promise<void> {
    await this.options.coordinator.write(metadata);
    this.epoch = metadata.epoch;
    this.blocked = metadata.blocked;
  }
  private synchronize(): void {
    if (this.disposed) return;
    try {
      const metadata = this.readMetadata();
      const changed = metadata.epoch !== this.epoch;
      const unblocked = this.blocked && !metadata.blocked;
      this.epoch = metadata.epoch;
      this.blocked = metadata.blocked;
      if (changed || metadata.blocked) {
        if (this.accessToken || this.snapshot.user || changed) this.clear();
        if (!this.actionPending)
          this.set({
            status: metadata.inFlight && metadata.blocked ? 'unavailable' : 'anonymous',
            user: null,
            error: metadata.inFlight && metadata.blocked ? new ApiError('SESSION_BLOCKED') : null,
          });
      }
      if (!metadata.blocked && !metadata.inFlight && (changed || unblocked) && !this.actionPending)
        void this.refresh();
    } catch {
      this.clear();
      this.set({
        status: 'unavailable',
        user: null,
        error: new ApiError('CAPABILITY_UNAVAILABLE'),
      });
    }
  }
  bootstrap = (): Promise<void> => {
    if (!this.bootstrapPromise) this.bootstrapPromise = this.refresh().then(() => this.reconcile());
    return this.bootstrapPromise;
  };
  private refresh(rejectedToken?: string): Promise<void> {
    if (this.refreshPromise) return this.refreshPromise;
    this.refreshPromise = this.performRefresh(rejectedToken).finally(() => {
      this.refreshPromise = null;
    });
    return this.refreshPromise;
  }
  assertCurrent = async (): Promise<void> => {
    if (this.actionPending) return;
    try {
      await this.options.coordinator.readLatest?.();
      this.synchronize();
    } catch {
      this.clear();
      const error = new ApiError('CAPABILITY_UNAVAILABLE');
      this.set({ status: 'unavailable', user: null, error });
      throw error;
    }
  };
  private async performRefresh(rejectedToken?: string): Promise<void> {
    try {
      await this.options.coordinator.run(async () => {
        if (this.actionPending) return;
        const metadata = this.readMetadata();
        if (metadata.inFlight) throw new ApiError('SESSION_BLOCKED');
        if (metadata.blocked) {
          this.epoch = metadata.epoch;
          this.blocked = true;
          this.clear();
          this.set({ status: 'anonymous', user: null, error: null });
          return;
        }
        if (metadata.epoch !== this.epoch && this.epoch !== -1) this.clear();
        this.epoch = metadata.epoch;
        this.blocked = false;
        if (this.valid() && (!rejectedToken || this.accessToken !== rejectedToken)) return;
        const generation = this.generation;
        const operation = this.operationId();
        await this.remember({ ...metadata, inFlight: operation });
        this.set({
          status: this.snapshot.user ? 'refreshing' : 'bootstrapping',
          user: this.snapshot.user,
          error: null,
        });
        try {
          const data = await this.options.api.refresh();
          const current = this.readMetadata();
          if (current.inFlight === operation)
            await this.remember({ epoch: current.epoch, blocked: current.blocked });
          if (this.matches(generation, metadata.epoch)) this.establish(data);
        } catch (error) {
          const failure = normalizeApiError(error);
          if (!this.matches(generation, metadata.epoch)) {
            // A local logout is waiting for this operation; release a known outcome only.
            const current = this.readMetadata();
            if (failure.status !== null && failure.status < 500 && current.inFlight === operation)
              await this.remember({ epoch: current.epoch, blocked: current.blocked });
            return;
          }
          if (failure.status === 401) {
            await this.remember({ epoch: metadata.epoch + 1, blocked: true });
            this.clear();
            this.set({ status: 'anonymous', user: null, error: null });
          } else if (failure.status !== null && failure.status < 500) {
            await this.remember({ epoch: metadata.epoch, blocked: false });
            this.clear();
            this.set({ status: 'unavailable', user: null, error: failure });
          } else {
            await this.remember({ epoch: metadata.epoch + 1, blocked: true, inFlight: operation });
            this.clear();
            this.set({ status: 'unavailable', user: null, error: new ApiError('SESSION_BLOCKED') });
          }
        }
      });
    } catch (error) {
      this.clear();
      this.set({
        status: 'unavailable',
        user: null,
        error: error instanceof ApiError ? error : new ApiError('CAPABILITY_UNAVAILABLE'),
      });
    }
  }
  getAccessToken = async (): Promise<string> => {
    if (this.actionPending) throw new ApiError('SESSION_CHANGED');
    // Check committed metadata even if a background tab missed a notification.
    await this.assertCurrent();
    const metadata = this.readMetadata();
    if (metadata.epoch !== this.epoch || metadata.blocked) this.synchronize();
    if (this.actionPending) throw new ApiError('SESSION_CHANGED');
    if (!this.valid()) await this.refresh();
    if (!this.accessToken || this.snapshot.status !== 'authenticated')
      throw this.snapshot.error ?? new ApiError('UNAUTHENTICATED', 401);
    return this.accessToken;
  };
  refreshAfter401 = async (rejectedToken?: string): Promise<string> => {
    if (this.actionPending) throw new ApiError('SESSION_CHANGED');
    await this.refresh(rejectedToken ?? this.accessToken ?? undefined);
    if (!this.accessToken || this.snapshot.status !== 'authenticated')
      throw this.snapshot.error ?? new ApiError('UNAUTHENTICATED', 401);
    return this.accessToken;
  };
  login = (input: LoginInput): Promise<void> =>
    this.authenticate(() => this.options.api.login(input));
  signup = (input: SignupInput): Promise<void> =>
    this.authenticate(() => this.options.api.signup(input));
  private async authenticate(request: () => Promise<SessionData>): Promise<void> {
    if (this.actionPending) return;
    this.pendingActions++;
    this.clear();
    const generation = this.generation;
    this.set({ status: 'authenticating', user: null, error: null });
    try {
      await this.options.coordinator.run(async () => {
        const metadata = this.readMetadata();
        if (metadata.inFlight) throw new ApiError('SESSION_BLOCKED');
        const epoch = metadata.epoch + 1;
        const operation = this.operationId();
        await this.remember({ epoch, blocked: true, inFlight: operation });
        try {
          const data = await request();
          if (!this.matches(generation, epoch)) {
            const current = this.readMetadata();
            if (current.inFlight === operation)
              await this.remember({ epoch: current.epoch, blocked: true });
            return;
          }
          await this.remember({ epoch, blocked: false });
          this.establish(data);
        } catch (error) {
          const failure = normalizeApiError(error);
          if (!this.matches(generation, epoch)) {
            const current = this.readMetadata();
            if (failure.status !== null && failure.status < 500 && current.inFlight === operation)
              await this.remember({ epoch: current.epoch, blocked: true });
            return;
          }
          if (failure.status !== null && failure.status < 500) {
            await this.remember({ epoch, blocked: true });
            this.set({ status: 'anonymous', user: null, error: failure });
          } else {
            await this.remember({ epoch, blocked: true, inFlight: operation });
            this.set({ status: 'unavailable', user: null, error: new ApiError('SESSION_BLOCKED') });
          }
        }
      });
    } catch (error) {
      this.set({
        status: 'unavailable',
        user: null,
        error: error instanceof ApiError ? error : new ApiError('CAPABILITY_UNAVAILABLE'),
      });
    } finally {
      this.pendingActions--;
    }
  }
  logout = async (): Promise<void> => {
    // Clear this tab immediately; publish the epoch under the same cookie-operation lock.
    if (this.snapshot.status === 'loggingOut') return;
    this.clear();
    this.pendingActions++;
    this.set({ status: 'loggingOut', user: null, error: null });
    try {
      await this.options.coordinator.run(async () => {
        const metadata = this.readMetadata();
        if (metadata.inFlight) throw new ApiError('SESSION_BLOCKED');
        const epoch = metadata.epoch + 1;
        const operation = this.operationId();
        await this.remember({ epoch, blocked: true, inFlight: operation });
        try {
          await this.options.api.logout();
          await this.remember({ epoch, blocked: true });
          this.set({ status: 'anonymous', user: null, error: null });
        } catch (error) {
          const failure = normalizeApiError(error);
          // A 401 also covers malformed/duplicate cookies; only 204 confirms revocation.
          await this.remember({
            epoch,
            blocked: true,
            ...(failure.status === null || failure.status >= 500 ? { inFlight: operation } : {}),
          });
          this.set({
            status: 'signedOutPendingRevocation',
            user: null,
            error: new ApiError(
              failure.status === null || failure.status >= 500
                ? 'SESSION_BLOCKED'
                : 'REVOCATION_UNCONFIRMED',
            ),
          });
        }
      });
    } catch (error) {
      this.set({
        status: 'signedOutPendingRevocation',
        user: null,
        error: error instanceof ApiError ? error : new ApiError('CAPABILITY_UNAVAILABLE'),
      });
    } finally {
      this.pendingActions--;
    }
  };
  retrySession = async (): Promise<void> => {
    if (this.snapshot.status === 'signedOutPendingRevocation') return this.logout();
    await this.refresh();
  };
  reconcile = (): Promise<void> => {
    if (this.reconcilePromise) return this.reconcilePromise;
    const reconciliation = this.reconcileCurrent()
      .catch(() => {
        this.clear();
        this.set({
          status: 'unavailable',
          user: null,
          error: new ApiError('CAPABILITY_UNAVAILABLE'),
        });
      })
      .finally(() => {
        if (this.reconcilePromise === reconciliation) this.reconcilePromise = null;
      });
    this.reconcilePromise = reconciliation;
    return reconciliation;
  };
  private async reconcileCurrent(): Promise<void> {
    if (this.actionPending || !this.snapshot.user) return;
    await this.assertCurrent();
    if (this.actionPending || !this.snapshot.user) return;
    const generation = this.generation;
    try {
      const token = await this.getAccessToken();
      const user = await this.options.api.me(token);
      await this.assertCurrent();
      if (generation !== this.getGeneration()) return;
      await this.applyUser(user, generation);
    } catch (error) {
      if (generation !== this.getGeneration()) return;
      const failure = normalizeApiError(error);
      if (failure.status === 401) {
        try {
          const token = await this.refreshAfter401(this.accessToken ?? undefined);
          const user = await this.options.api.me(token);
          await this.assertCurrent();
          if (generation === this.getGeneration()) await this.applyUser(user, generation);
        } catch {
          if (generation === this.generation && this.snapshot.status === 'authenticated') {
            this.clear();
            this.set({
              status: 'unavailable',
              user: null,
              error: new ApiError('SESSION_UNAVAILABLE'),
            });
          }
        }
      } else if ((failure.status !== null && failure.status >= 500) || failure.status === null) {
        this.set({ ...this.snapshot, error: failure });
      }
    }
  }
  private async applyUser(user: User, expectedGeneration: number): Promise<void> {
    const previous = this.snapshot.user;
    const expectedEpoch = this.epoch;
    if (!previous || expectedGeneration !== this.generation || this.actionPending) return;
    if (
      previous.id !== user.id ||
      previous.role !== user.role ||
      previous.organizationId !== user.organizationId
    ) {
      await this.options.coordinator.run(async () => {
        const metadata = this.readMetadata();
        if (
          metadata.blocked ||
          metadata.inFlight ||
          metadata.epoch !== expectedEpoch ||
          expectedGeneration !== this.generation ||
          this.actionPending ||
          this.snapshot.user?.id !== previous.id
        )
          return;
        const token = this.accessToken;
        const expires = this.expiresAt;
        this.clear();
        await this.remember({ epoch: metadata.epoch + 1, blocked: false });
        this.accessToken = token;
        this.expiresAt = expires;
        this.set({ status: 'authenticated', user, error: null });
      });
    } else if (
      expectedGeneration === this.getGeneration() &&
      expectedEpoch === this.epoch &&
      !this.actionPending
    ) {
      this.set({ ...this.snapshot, user, error: null });
    }
  }
  dispose(): void {
    this.disposed = true;
    this.unsubscribe();
    this.options.coordinator.dispose?.();
    this.listeners.clear();
    this.accessToken = null;
  }
}
