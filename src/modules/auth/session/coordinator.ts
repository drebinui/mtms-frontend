import { ApiError } from '../../../api/errors';
import { IndexedMetadataStore, validateMetadata, type MetadataStore } from './metadata-store';

// Coordination metadata is deliberately credential-free.
export interface Metadata {
  epoch: number;
  blocked: boolean;
  inFlight?: string;
}
export interface Coordinator {
  run<T>(callback: () => Promise<T>): Promise<T>;
  read(): Metadata;
  readLatest?(): Promise<Metadata>;
  write(value: Metadata): void | Promise<void>;
  subscribe(callback: () => void): () => void;
  dispose?(): void;
}
export class BrowserCoordinator implements Coordinator {
  private readonly key = 'mtms.session';
  private readonly channel: BroadcastChannel | null;
  private metadata: Metadata | null = null;
  private failure: ApiError | null = null;
  constructor(private readonly store: MetadataStore = new IndexedMetadataStore()) {
    try {
      this.channel =
        typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(this.key) : null;
    } catch {
      this.channel = null;
    }
  }
  async run<T>(callback: () => Promise<T>): Promise<T> {
    if (!window.isSecureContext || !navigator.locks) throw new ApiError('CAPABILITY_UNAVAILABLE');
    return navigator.locks.request(this.key, { mode: 'exclusive' }, async () => {
      // localStorage may expose a stale cross-process cache even after a native lock changes owner.
      await this.readLatest();
      return callback();
    });
  }
  private hint(): Metadata {
    try {
      const value = localStorage.getItem(this.key);
      return value ? validateMetadata(JSON.parse(value)) : { epoch: 0, blocked: false };
    } catch {
      throw new ApiError('CAPABILITY_UNAVAILABLE');
    }
  }
  read(): Metadata {
    if (this.failure) throw this.failure;
    return { ...(this.metadata ?? this.hint()) };
  }
  async readLatest(): Promise<Metadata> {
    try {
      this.metadata = (await this.store.read()) ?? this.hint();
      this.failure = null;
      return { ...this.metadata };
    } catch {
      this.failure = new ApiError('CAPABILITY_UNAVAILABLE');
      throw this.failure;
    }
  }
  async write(value: Metadata): Promise<void> {
    try {
      await this.store.write(value);
      this.metadata = { ...value };
      // This is a notification hint, never the authoritative cross-process read.
      localStorage.setItem(this.key, JSON.stringify(value));
    } catch {
      this.failure = new ApiError('CAPABILITY_UNAVAILABLE');
      throw this.failure;
    }
    try {
      this.channel?.postMessage({ type: 'session-changed' });
    } catch {
      /* Non-sensitive storage/focus notifications remain available. */
    }
  }
  subscribe(callback: () => void): () => void {
    let active = true;
    const notify = () => {
      void this.readLatest().then(
        () => {
          if (active) callback();
        },
        () => {
          if (active) callback();
        },
      );
    };
    const storage = (event: StorageEvent) => {
      if (event.key === this.key || event.key === null) notify();
    };
    this.channel?.addEventListener('message', notify);
    window.addEventListener('storage', storage);
    return () => {
      active = false;
      this.channel?.removeEventListener('message', notify);
      window.removeEventListener('storage', storage);
    };
  }
  dispose(): void {
    this.channel?.close();
    this.store.close?.();
  }
}
