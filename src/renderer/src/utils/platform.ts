/**
 * Runtime/build platform helpers for the Android (mobile) build.
 *
 * `isMobile` is true when the renderer runs outside Electron: either the
 * Capacitor WebView build (VITE_MOBILE=1 injected by vite.config.mobile)
 * or any host without the preload bridge (runtime fallback). Desktop
 * builds never define VITE_MOBILE and always have the bridge, so every
 * branch keyed on this stays dead code for them.
 */
export const isMobile: boolean = import.meta.env.VITE_MOBILE === '1' || !window.electron;

const noop = (): void => {};

/**
 * Mobile builds run without a preload script, so `window.electron` is
 * undefined. Install a no-op bridge so the shared renderer code keeps
 * working unguarded — every desktop-window IPC simply does nothing.
 * Real behaviors (in-window player routing etc.) branch on `isMobile`
 * at their call sites instead. Must run before any component, the
 * router module or the logger touches `window.electron`.
 */
export const installMobileBridge = (): void => {
  if (window.electron) return;

  window.electron = {
    ipcRenderer: {
      invoke: async (): Promise<any> => undefined,
      send: noop,
      sendSync: (): any => undefined,
      sendTo: noop,
      postMessage: noop,
      on: noop,
      once: noop,
      addListener: noop,
      removeListener: noop,
      removeAllListeners: noop,
    },
    webFrame: {},
    process: { env: {} },
    nativeTheme: { shouldUseDarkColors: false },
    clipboard: { readText: async (): Promise<string> => '', writeText: noop },
    crashReporter: {},
    contextBridge: {},
  } as unknown as Window['electron'];

  window.removeLoading = noop;
};
