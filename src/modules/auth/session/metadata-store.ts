import { ApiError } from '../../../api/errors';
import type { Metadata } from './coordinator';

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
export interface MetadataStore {
  read(): Promise<Metadata | undefined>;
  write(value: Metadata): Promise<void>;
  close?(): void;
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
        const request = indexedDB.open('mtms-session-coordination', 1);
        request.onupgradeneeded = () => {
          request.result.createObjectStore('session');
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
      const transaction = db.transaction('session', 'readonly');
      const request = transaction.objectStore('session').get('current');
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
      const transaction = db.transaction('session', 'readwrite');
      transaction.objectStore('session').put(value, 'current');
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
