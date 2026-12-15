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

function errorName(error: unknown): unknown {
  if (typeof error === 'object' && error !== null && 'name' in error) return error.name;
  return undefined;
}

export function isQuotaError(error: unknown): boolean {
  if (error instanceof GalleryError) return error.code === 'quota';
  if (typeof error !== 'object' || error === null) return false;
  if ('name' in error && error.name === 'QuotaExceededError') return true;
  if ('code' in error && error.code === 22) return true;
  if ('message' in error && typeof error.message === 'string' && /quota/i.test(error.message)) {
    return true;
  }
  return false;
}

function toGalleryError(error: unknown, fallbackCode: GalleryErrorCode = 'unknown'): GalleryError {
  if (error instanceof GalleryError) return error;
  if (isQuotaError(error)) return new GalleryError('quota', QUOTA_MESSAGE);
  if (fallbackCode === 'unavailable') {
    return new GalleryError('unavailable', UNAVAILABLE_MESSAGE);
  }
  const name = errorName(error);
  if (name === 'SecurityError' || name === 'NotSupportedError' || name === 'InvalidStateError') {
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

    request.onupgradeneeded = () => {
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
    };

    request.onerror = () => {
      reject(toGalleryError(request.error, 'unavailable'));
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

function createId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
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
      const fail = (error: unknown) => {
        if (settled) return;
        settled = true;
        reject(toGalleryError(error, 'unknown'));
      };

      let tx: IDBTransaction;
      try {
        tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.put(item);
        request.onerror = () => fail(request.error);
      } catch (error) {
        fail(error);
        return;
      }

      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      tx.onerror = () => fail(tx.error);
      tx.onabort = () => fail(tx.error);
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
        const request = store.getAll();
        request.onsuccess = () => {
          const raw: unknown = request.result;
          const items = Array.isArray(raw) ? (raw as GalleryItem[]) : [];
          items.sort((a, b) => b.createdAt - a.createdAt);
          resolve(items);
        };
        request.onerror = () => reject(toGalleryError(request.error, 'unknown'));
      } catch (error) {
        reject(toGalleryError(error, 'unknown'));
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
      const fail = (error: unknown) => {
        if (settled) return;
        settled = true;
        reject(toGalleryError(error, 'unknown'));
      };

      let tx: IDBTransaction;
      try {
        tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.delete(id);
        request.onerror = () => fail(request.error);
      } catch (error) {
        fail(error);
        return;
      }

      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      tx.onerror = () => fail(tx.error);
      tx.onabort = () => fail(tx.error);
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
      const fail = (error: unknown) => {
        if (settled) return;
        settled = true;
        reject(toGalleryError(error, 'unknown'));
      };

      let tx: IDBTransaction;
      try {
        tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const request = store.clear();
        request.onerror = () => fail(request.error);
      } catch (error) {
        fail(error);
        return;
      }

      tx.oncomplete = () => {
        if (settled) return;
        settled = true;
        resolve();
      };
      tx.onerror = () => fail(tx.error);
      tx.onabort = () => fail(tx.error);
    });
  } finally {
    db.close();
  }
}

export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (typeof navigator === 'undefined') return false;
    const storage = navigator.storage;
    if (!storage || typeof storage.persist !== 'function') return false;
    return await storage.persist();
  } catch {
    return false;
  }
}

export async function storageEstimate(): Promise<{ usage?: number; quota?: number }> {
  try {
    if (typeof navigator === 'undefined') return {};
    const storage = navigator.storage;
    if (!storage || typeof storage.estimate !== 'function') return {};
    const estimate = await storage.estimate();
    const result: { usage?: number; quota?: number } = {};
    if (typeof estimate.usage === 'number') result.usage = estimate.usage;
    if (typeof estimate.quota === 'number') result.quota = estimate.quota;
    return result;
  } catch {
    return {};
  }
}
