import {
  SESSION_DATABASE,
  SESSION_DATABASE_VERSION,
  SESSION_STORE,
  SESSION_RECORD,
} from '../constants/session';
import { ApiError } from './apiErrors';
import type { Metadata, MetadataStore } from '../interfaces/session';

export function validateMetadata(value: unknown): Metadata {
  if (!value || typeof value !== 'object') throw new ApiError('CAPABILITY_UNAVAILABLE');
  const item = value as Partial<Metadata>;
  if (
    !Number.isSafeInteger(item.epoch) ||
    item.epoch! < 0 ||
    typeof item.blocked !== 'boolean' ||
    (item.inFlight !== undefined && typeof item.inFlight !== 'string')
  )
    throw new ApiError('CAPABILITY_UNAVAILABLE');
  return {
    epoch: item.epoch!,
    blocked: item.blocked,
    ...(item.inFlight ? { inFlight: item.inFlight } : {}),
  };
}
/** IndexedDB transactions provide cross-process commit visibility before the next lock owner reads. */
export class IndexedMetadataStore implements MetadataStore {
  private database: Promise<IDBDatabase> | null = null;
  private open(): Promise<IDBDatabase> {
    if (!this.database)
      this.database = new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
          reject(new ApiError('CAPABILITY_UNAVAILABLE'));
          return;
        }
        const request = indexedDB.open(SESSION_DATABASE, SESSION_DATABASE_VERSION);
        request.onupgradeneeded = () => {
          request.result.createObjectStore(SESSION_STORE);
        };
        request.onerror = request.onblocked = () => reject(new ApiError('CAPABILITY_UNAVAILABLE'));
        request.onsuccess = () => {
          const db = request.result;
          db.onversionchange = () => db.close();
          resolve(db);
        };
      });
    return this.database;
  }
  async read(): Promise<Metadata | undefined> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(SESSION_STORE, 'readonly');
      const request = transaction.objectStore(SESSION_STORE).get(SESSION_RECORD);
      transaction.oncomplete = () => {
        try {
          resolve(request.result === undefined ? undefined : validateMetadata(request.result));
        } catch {
          reject(new ApiError('CAPABILITY_UNAVAILABLE'));
        }
      };
      transaction.onerror = transaction.onabort = () =>
        reject(new ApiError('CAPABILITY_UNAVAILABLE'));
    });
  }
  async write(value: Metadata): Promise<void> {
    const db = await this.open();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction(SESSION_STORE, 'readwrite');
      transaction.objectStore(SESSION_STORE).put(value, SESSION_RECORD);
      transaction.oncomplete = () => resolve();
      transaction.onerror = transaction.onabort = () =>
        reject(new ApiError('CAPABILITY_UNAVAILABLE'));
    });
  }
  close(): void {
    void this.database?.then(
      (db) => db.close(),
      () => undefined,
    );
  }
}
