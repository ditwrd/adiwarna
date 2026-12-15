import { IDBObjectStore as FakeIDBObjectStore, indexedDB as fakeIndexedDB } from 'fake-indexeddb';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_SETTINGS,
  SETTINGS_STORAGE_KEY,
  loadSettings,
  resetSettings,
  saveSettings,
} from '../../src/lib/storage/settings';
import type { Settings } from '../../src/lib/storage/settings';
import {
  GalleryError,
  addGalleryPhoto,
  clearGallery,
  deleteGalleryPhoto,
  isGalleryAvailable,
  isQuotaError,
  listGalleryPhotos,
  requestPersistentStorage,
  storageEstimate,
} from '../../src/lib/storage/gallery';
import { blobToFile, canShareFile, shareFile } from '../../src/lib/share';

globalThis.indexedDB = fakeIndexedDB;

interface MemoryStorage {
  store: Map<string, string>;
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

function createMemoryStorage(): MemoryStorage {
  const store = new Map<string, string>();

  return {
    store,
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

function makePhoto(createdAt: number, templateId = 'rule-of-thirds') {
  return {
    blob: new Blob(['photo-data'], { type: 'image/jpeg' }),
    templateId,
    createdAt,
    width: 10,
    height: 20,
  };
}

describe('settings storage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('persists and restores settings through an injected storage', () => {
    const storage = createMemoryStorage();

    const settings: Settings = {
      templateId: 'golden-ratio',
      overlayVisible: false,
      opacity: 0.8,
      aspect: '16:9',
      coachMode: true,
      onboardingSeen: true,
      burnOverlay: true,
      saveMirrored: true,
    };

    expect(saveSettings(settings, storage)).toBe(true);
    expect(storage.store.has(SETTINGS_STORAGE_KEY)).toBe(true);
    expect(loadSettings(storage)).toEqual(settings);
  });

  it('persists and restores settings through global localStorage', () => {
    const storage = createMemoryStorage();
    vi.stubGlobal('localStorage', storage);

    const settings: Settings = { ...DEFAULT_SETTINGS, templateId: 'phi-grid', aspect: '4:3' };
    expect(saveSettings(settings)).toBe(true);
    expect(loadSettings()).toEqual(settings);
  });

  it('returns defaults for missing or invalid JSON', () => {
    const missing = createMemoryStorage();
    expect(loadSettings(missing)).toEqual(DEFAULT_SETTINGS);

    const corrupt = createMemoryStorage();
    corrupt.store.set(SETTINGS_STORAGE_KEY, '{not json');
    expect(loadSettings(corrupt)).toEqual(DEFAULT_SETTINGS);

    const array = createMemoryStorage();
    array.store.set(SETTINGS_STORAGE_KEY, '[]');
    expect(loadSettings(array)).toEqual(DEFAULT_SETTINGS);

    const primitive = createMemoryStorage();
    primitive.store.set(SETTINGS_STORAGE_KEY, 'null');
    expect(loadSettings(primitive)).toEqual(DEFAULT_SETTINGS);
  });

  it('validates partial fields and merges them onto defaults', () => {
    const storage = createMemoryStorage();
    storage.store.set(
      SETTINGS_STORAGE_KEY,
      JSON.stringify({
        templateId: 'custom-template-id',
        overlayVisible: 'yes',
        opacity: 0.01,
        aspect: '7:1',
        coachMode: true,
        onboardingSeen: 1,
        burnOverlay: false,
        saveMirrored: 'no',
        extra: 'ignored',
      }),
    );

    expect(loadSettings(storage)).toEqual({
      templateId: 'custom-template-id',
      overlayVisible: true,
      opacity: 0.15,
      aspect: 'auto',
      coachMode: true,
      onboardingSeen: false,
      burnOverlay: false,
      saveMirrored: false,
    });
  });

  it('clamps opacity to the supported range and rejects empty template ids', () => {
    const high = createMemoryStorage();
    high.store.set(SETTINGS_STORAGE_KEY, JSON.stringify({ opacity: 3.5, templateId: '   ' }));
    const highSettings = loadSettings(high);
    expect(highSettings.opacity).toBe(1);
    expect(highSettings.templateId).toBe(DEFAULT_SETTINGS.templateId);

    const low = createMemoryStorage();
    low.store.set(SETTINGS_STORAGE_KEY, JSON.stringify({ opacity: -2 }));
    expect(loadSettings(low).opacity).toBe(0.15);

    const invalid = createMemoryStorage();
    invalid.store.set(SETTINGS_STORAGE_KEY, JSON.stringify({ opacity: '0.4' }));
    expect(loadSettings(invalid).opacity).toBe(DEFAULT_SETTINGS.opacity);
  });

  it('accepts every defined output aspect and rejects unknown values', () => {
    for (const aspect of ['auto', '1:1', '4:5', '3:4', '4:3', '16:9', '9:16'] as const) {
      const storage = createMemoryStorage();
      storage.store.set(SETTINGS_STORAGE_KEY, JSON.stringify({ aspect }));
      expect(loadSettings(storage).aspect).toBe(aspect);
    }

    const invalid = createMemoryStorage();
    invalid.store.set(SETTINGS_STORAGE_KEY, JSON.stringify({ aspect: '2:1' }));
    expect(loadSettings(invalid).aspect).toBe('auto');
  });

  it('never throws when storage access fails', () => {
    const throwing = {
      getItem: () => {
        throw new Error('security error');
      },
    };

    expect(loadSettings(throwing)).toEqual(DEFAULT_SETTINGS);

    const failingSet = {
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      },
    };

    expect(saveSettings(DEFAULT_SETTINGS, failingSet)).toBe(false);

    const failingRemove = {
      removeItem: () => {
        throw new Error('nope');
      },
    };

    expect(resetSettings(failingRemove)).toEqual(DEFAULT_SETTINGS);
  });

  it('reset removes the stored key and returns a fresh defaults copy', () => {
    const storage = createMemoryStorage();
    saveSettings({ ...DEFAULT_SETTINGS, coachMode: true }, storage);
    expect(storage.store.has(SETTINGS_STORAGE_KEY)).toBe(true);

    const reset = resetSettings(storage);
    expect(storage.store.has(SETTINGS_STORAGE_KEY)).toBe(false);
    expect(reset).toEqual(DEFAULT_SETTINGS);
    expect(reset).not.toBe(DEFAULT_SETTINGS);
  });
});

describe('gallery storage', () => {
  beforeEach(async () => {
    await clearGallery();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('reports availability when indexedDB exists', () => {
    expect(isGalleryAvailable()).toBe(true);
  });

  it('adds, lists newest first, deletes, and clears photos', async () => {
    const oldest = await addGalleryPhoto(makePhoto(100, 'rule-of-thirds'));
    const newest = await addGalleryPhoto(makePhoto(300, 'phi-grid'));
    const middle = await addGalleryPhoto(makePhoto(200, 'golden-triangle'));

    expect(oldest.id).toEqual(expect.any(String));
    expect(oldest.id.length).toBeGreaterThan(0);
    expect(oldest.id).not.toBe(newest.id);
    expect(newest.createdAt).toBe(300);
    expect(newest.width).toBe(10);

    let items = await listGalleryPhotos();
    expect(items.map((item) => item.id)).toEqual([newest.id, middle.id, oldest.id]);
    expect(items[0]?.templateId).toBe('phi-grid');
    expect(items[0]?.blob).toBeInstanceOf(Blob);
    expect(items[0]?.blob.type).toBe('image/jpeg');

    await deleteGalleryPhoto(middle.id);
    items = await listGalleryPhotos();
    expect(items.map((item) => item.id)).toEqual([newest.id, oldest.id]);

    await clearGallery();
    expect(await listGalleryPhotos()).toEqual([]);
  });

  it('maps a quota error from put to GalleryError with code quota', async () => {
    vi.spyOn(FakeIDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
    });

    const error = await addGalleryPhoto(makePhoto(500)).catch((caught: Error) => caught);
    expect(error).toBeInstanceOf(GalleryError);

    if (!(error instanceof GalleryError)) throw new Error('Expected GalleryError');
    expect(error.code).toBe('quota');
    expect(error.message.toLowerCase()).toMatch(/export|delete/);
  });

  it('rejects with an unavailable GalleryError when indexedDB is missing', async () => {
    vi.stubGlobal('indexedDB', undefined);
    expect(isGalleryAvailable()).toBe(false);

    const error = await listGalleryPhotos().catch((caught: Error) => caught);
    expect(error).toBeInstanceOf(GalleryError);

    if (!(error instanceof GalleryError)) throw new Error('Expected GalleryError');
    expect(error.code).toBe('unavailable');
  });

  it('detects quota errors from several error shapes', () => {
    expect(isQuotaError(new DOMException('full', 'QuotaExceededError'))).toBe(true);
    expect(isQuotaError({ code: 22 })).toBe(true);
    expect(isQuotaError(new Error('Storage quota exceeded'))).toBe(true);
    expect(isQuotaError(new DOMException('missing', 'NotFoundError'))).toBe(false);
    expect(isQuotaError(new Error('some other failure'))).toBe(false);
    expect(isQuotaError(null)).toBe(false);
    expect(isQuotaError('quota')).toBe(false);
  });

  it('feature-detects persistent storage and estimates', async () => {
    vi.stubGlobal('navigator', {});
    await expect(requestPersistentStorage()).resolves.toBe(false);
    await expect(storageEstimate()).resolves.toEqual({});

    vi.stubGlobal('navigator', {
      storage: {
        persist: () => Promise.resolve(true),
        estimate: () => Promise.resolve({ usage: 123, quota: 456 }),
      },
    });
    await expect(requestPersistentStorage()).resolves.toBe(true);
    await expect(storageEstimate()).resolves.toEqual({ usage: 123, quota: 456 });

    vi.stubGlobal('navigator', {
      storage: {
        persist: () => Promise.reject(new Error('denied')),
        estimate: () => Promise.reject(new Error('unavailable')),
      },
    });
    await expect(requestPersistentStorage()).resolves.toBe(false);
    await expect(storageEstimate()).resolves.toEqual({});
  });
});

describe('share helpers', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('blobToFile applies default filename and JPEG type', () => {
    const blob = new Blob(['image-bytes'], { type: '' });
    const file = blobToFile(blob);
    expect(file.name).toMatch(/^adiwarna-\d+\.jpg$/);
    expect(file.type).toBe('image/jpeg');
    expect(file.size).toBe(blob.size);

    const typed = blobToFile(new Blob(['x'], { type: 'image/png' }), 'photo.png');
    expect(typed.name).toBe('photo.png');
    expect(typed.type).toBe('image/png');
  });

  it('canShareFile is false when share or canShare is missing or throws', () => {
    const file = blobToFile(new Blob(['x'], { type: 'image/jpeg' }));

    vi.stubGlobal('navigator', {});
    expect(canShareFile(file)).toBe(false);

    vi.stubGlobal('navigator', { share: vi.fn<() => Promise<void>>() });
    expect(canShareFile(file)).toBe(false);

    vi.stubGlobal('navigator', {
      share: vi.fn<() => Promise<void>>(),
      canShare: () => {
        throw new Error('not allowed');
      },
    });
    expect(canShareFile(file)).toBe(false);

    vi.stubGlobal('navigator', {
      share: vi.fn<() => Promise<void>>(),
      canShare: () => false,
    });
    expect(canShareFile(file)).toBe(false);
  });

  it('shareFile returns shared on resolve', async () => {
    const file = blobToFile(new Blob(['x'], { type: 'image/jpeg' }));
    const share = vi.fn<() => Promise<void>>().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', {
      share,
      canShare: () => true,
    });

    await expect(shareFile(file)).resolves.toBe('shared');
    expect(share).toHaveBeenCalledWith({ files: [file], title: 'Adiwarna photo' });
  });

  it('shareFile returns cancelled on AbortError', async () => {
    const file = blobToFile(new Blob(['x'], { type: 'image/jpeg' }));
    vi.stubGlobal('navigator', {
      share: vi
        .fn<() => Promise<void>>()
        .mockRejectedValue(new DOMException('Aborted', 'AbortError')),
      canShare: () => true,
    });

    await expect(shareFile(file)).resolves.toBe('cancelled');
  });

  it('shareFile returns unsupported on missing support or other rejection', async () => {
    const file = blobToFile(new Blob(['x'], { type: 'image/jpeg' }));

    vi.stubGlobal('navigator', {});
    await expect(shareFile(file)).resolves.toBe('unsupported');

    vi.stubGlobal('navigator', {
      share: vi.fn<() => Promise<void>>().mockRejectedValue(new Error('share failed')),
      canShare: () => true,
    });
    await expect(shareFile(file)).resolves.toBe('unsupported');
  });
});
