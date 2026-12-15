/**
 * Manual service-worker registration with prompt updates.
 *
 * vite-plugin-pwa generates `dist/sw.js` (Workbox generateSW) without
 * skipWaiting/clientsClaim. We register it ourselves with
 * `updateViaCache: 'none'` so an updated worker is detected promptly, show a
 * non-blocking prompt, and only send SKIP_WAITING when the user asks to reload.
 */

export type PwaError = Error | DOMException;

export interface PwaCallbacks {
  onNeedRefresh?: () => void;
  onOfflineReady?: () => void;
  onError?: (error: PwaError) => void;
}

function normalizePwaError(cause: unknown): PwaError {
  if (cause instanceof Error || cause instanceof DOMException) return cause;

  return new Error(String(cause), { cause });
}

export interface PwaController {
  /** Ask the waiting worker to activate and reload once it takes control. */
  applyUpdate: () => void;
  /** Manually check for a new service worker. */
  checkForUpdate: () => Promise<void>;
}

const NOOP: PwaController = {
  applyUpdate: () => {},
  checkForUpdate: async () => {},
};

export function initPwa(callbacks: PwaCallbacks = {}): PwaController {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return NOOP;
  }

  if (import.meta.env.DEV) {
    return NOOP;
  }

  let registration: ServiceWorkerRegistration | null = null;
  let waitingWorker: ServiceWorker | null = null;
  let reloading = false;

  const promptIfUpdate = (worker: ServiceWorker | null) => {
    if (!worker) return;

    // An installed worker is an update only when a controller already exists.
    if (!navigator.serviceWorker.controller) return;
    waitingWorker = worker;
    callbacks.onNeedRefresh?.();
  };

  const trackInstalling = (worker: ServiceWorker | null) => {
    if (!worker) return;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed') {
        if (navigator.serviceWorker.controller) {
          promptIfUpdate(worker);
        } else {
          callbacks.onOfflineReady?.();
        }
      }
    });
  };

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloading) return;
    reloading = true;
    window.location.reload();
  });

  const register = async () => {
    try {
      const reg = await navigator.serviceWorker.register('/sw.js', {
        scope: '/',
        updateViaCache: 'none',
      });

      registration = reg;

      if (reg.waiting && navigator.serviceWorker.controller) {
        promptIfUpdate(reg.waiting);
      }

      reg.addEventListener('updatefound', () => {
        trackInstalling(reg.installing);
      });
      trackInstalling(reg.installing);

      if (!navigator.serviceWorker.controller) {
        // First install: wait until it finishes installing to signal offline readiness.
        reg.addEventListener('updatefound', () => {
          const worker = reg.installing;
          worker?.addEventListener('statechange', () => {
            if (worker.state === 'installed' && !navigator.serviceWorker.controller) {
              callbacks.onOfflineReady?.();
            }
          });
        });
      }
    } catch (cause) {
      callbacks.onError?.(normalizePwaError(cause));
    }
  };

  void register();

  return {
    applyUpdate: () => {
      if (!waitingWorker) return;
      reloading = false;
      waitingWorker.postMessage({ type: 'SKIP_WAITING' }, []);
    },
    checkForUpdate: async () => {
      try {
        await registration?.update();
      } catch (cause) {
        callbacks.onError?.(normalizePwaError(cause));
      }
    },
  };
}
