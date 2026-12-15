export interface GalleryItem {
  id: string;
  blob: Blob;
  templateId: string;
  createdAt: number;
  width?: number;
  height?: number;
}

export type GalleryErrorCode = 'quota' | 'unavailable' | 'unknown';

const QUOTA_MESSAGE =
  'Your device is out of storage space for photos. Export or delete some photos, then try again.';

const UNAVAILABLE_MESSAGE =
  'Photo storage is not available in this browser. You can still save photos to your device.';

const UNKNOWN_MESSAGE = 'Something went wrong while accessing photo storage. Please try again.';

export class GalleryError extends Error {
  readonly code: GalleryErrorCode;

  constructor(code: GalleryErrorCode, message: string) {
    super(message);
    this.name = 'GalleryError';
    this.code = code;
  }
}

function isObjectLike(cause: unknown): cause is object {
  return cause !== null && Object(cause) === cause;
}

function isStringValue(value: unknown): value is string {
  return String(value) === value;
}

export function isQuotaError(cause: unknown): boolean {
  if (cause instanceof GalleryError) return cause.code === 'quota';

  if (!isObjectLike(cause)) return false;

  if ('name' in cause && isStringValue(cause.name) && cause.name === 'QuotaExceededError') {
    return true;
  }

  if ('code' in cause && cause.code === 22) return true;

  if ('message' in cause && isStringValue(cause.message) && /quota/i.test(cause.message)) {
    return true;
  }

  return false;
}

function toGalleryError(cause: unknown, fallbackCode: GalleryErrorCode = 'unknown'): GalleryError {
  if (cause instanceof GalleryError) return cause;

  if (isQuotaError(cause)) return new GalleryError('quota', QUOTA_MESSAGE);

  if (fallbackCode === 'unavailable') {
    return new GalleryError('unavailable', UNAVAILABLE_MESSAGE);
  }

  if (
    isObjectLike(cause) &&
    'name' in cause &&
    isStringValue(cause.name) &&
    (cause.name === 'SecurityError' ||
      cause.name === 'NotSupportedError' ||
      cause.name === 'InvalidStateError')
  ) {
    return new GalleryError('unavailable', UNAVAILABLE_MESSAGE);
  }

  return new GalleryError('unknown', UNKNOWN_MESSAGE);
}

export function isGalleryAvailable(): boolean {
  return typeof indexedDB !== 'undefined' && indexedDB !== null;
}

const DB_NAME = 'adiwarna-gallery';
const DB_VERSION = 1;
const STORE_NAME = 'photos';
const CREATED_AT_INDEX = 'createdAt';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!isGalleryAvailable()) {
      reject(new GalleryError('unavailable', UNAVAILABLE_MESSAGE));

      return;
    }

    let request: IDBOpenDBRequest;

    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch {
      reject(new GalleryError('unavailable', UNAVAILABLE_MESSAGE));

      return;
    }

    request.addEventListener('upgradeneeded', () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex(CREATED_AT_INDEX, 'createdAt', { unique: false });
      } else if (request.transaction) {
        const store = request.transaction.objectStore(STORE_NAME);

        if (!store.indexNames.contains(CREATED_AT_INDEX)) {
          store.createIndex(CREATED_AT_INDEX, 'createdAt', { unique: false });
        }
      }
    });

    request.addEventListener('error', () => {
      reject(toGalleryError(request.error, 'unavailable'));
    });

    request.addEventListener('success', () => {
      const db = request.result;
      db.addEventListener('versionchange', () => db.close());
      resolve(db);
    });
  });
}

function createId(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
      return crypto.randomUUID();
    }
  } catch {
    // Fall through to the timestamp-based id.
  }

  return `${Date.now()}-${Math.random()}`;
}

export async function addGalleryPhoto(input: Omit<GalleryItem, 'id'>): Promise<GalleryItem> {
  const item: GalleryItem = { ...input, id: createId() };
  const db = await openDb();

  try {
    await new Promise<void>((resolve, reject) => {
      let settled = false;

      const fail = (cause: unknown) => {
        if (settled) return;
        settled = true;
        reject(toGalleryError(cause, 'unknown'));
      };

      let tx: IDBTransaction;

      try {
        tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.put(item);
        request.addEventListener('error', () => fail(request.error));
      } catch (cause) {
        fail(cause);

        return;
      }

      tx.addEventListener('complete', () => {
        if (settled) return;
        settled = true;
        resolve();
      });

      tx.addEventListener('error', () => fail(tx.error));
      tx.addEventListener('abort', () => fail(tx.error));
    });

    return item;
  } finally {
    db.close();
  }
}

export async function listGalleryPhotos(): Promise<GalleryItem[]> {
  const db = await openDb();

  try {
    return await new Promise<GalleryItem[]>((resolve, reject) => {
      let tx: IDBTransaction;

      try {
        tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const request: IDBRequest<GalleryItem[]> = store.getAll();
        request.addEventListener('success', () => {
          const items = Array.isArray(request.result) ? request.result : [];
          items.sort((a, b) => b.createdAt - a.createdAt);
          resolve(items);
        });

        request.addEventListener('error', () => reject(toGalleryError(request.error, 'unknown')));
      } catch (cause) {
        reject(toGalleryError(cause, 'unknown'));
      }
    });
  } finally {
    db.close();
  }
}

export async function deleteGalleryPhoto(id: string): Promise<void> {
  const db = await openDb();

  try {
    await new Promise<void>((resolve, reject) => {
      let settled = false;

      const fail = (cause: unknown) => {
        if (settled) return;
        settled = true;
        reject(toGalleryError(cause, 'unknown'));
      };

      let tx: IDBTransaction;

      try {
        tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.delete(id);
        request.addEventListener('error', () => fail(request.error));
      } catch (cause) {
        fail(cause);

        return;
      }

      tx.addEventListener('complete', () => {
        if (settled) return;
        settled = true;
        resolve();
      });

      tx.addEventListener('error', () => fail(tx.error));
      tx.addEventListener('abort', () => fail(tx.error));
    });
  } finally {
    db.close();
  }
}

export async function clearGallery(): Promise<void> {
  const db = await openDb();

  try {
    await new Promise<void>((resolve, reject) => {
      let settled = false;

      const fail = (cause: unknown) => {
        if (settled) return;
        settled = true;
        reject(toGalleryError(cause, 'unknown'));
      };

      let tx: IDBTransaction;

      try {
        tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.clear();
        request.addEventListener('error', () => fail(request.error));
      } catch (cause) {
        fail(cause);

        return;
      }

      tx.addEventListener('complete', () => {
        if (settled) return;
        settled = true;
        resolve();
      });

      tx.addEventListener('error', () => fail(tx.error));
      tx.addEventListener('abort', () => fail(tx.error));
    });
  } finally {
    db.close();
  }
}

export interface StorageUsage {
  usage?: number;
  quota?: number;
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined') return false;
    const storage = navigator.storage;

    if (!storage || !storage.persist) return false;

    return await storage.persist();
  } catch {
    return false;
  }
}

export async function storageEstimate(): Promise<StorageUsage> {
  try {
    if (typeof navigator === 'undefined') return {};
    const storage = navigator.storage;

    if (!storage || !storage.estimate) return {};
    const estimate = await storage.estimate();
    const result: StorageUsage = {};

    if (estimate.usage !== undefined) result.usage = estimate.usage;

    if (estimate.quota !== undefined) result.quota = estimate.quota;

    return result;
  } catch {
    return {};
  }
}
