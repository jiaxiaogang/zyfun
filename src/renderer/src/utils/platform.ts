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

const BOOT_TIMEOUT_MS = 30_000; // first launch unpacks the Node project from APK assets
const POLL_INTERVAL_MS = 500;
const HEALTH_URL = `${import.meta.env.VITE_API_URL}/api/v1/system/health`;

const bootStatus = (html: string): void => {
  // Pre-mount boot screen — inline styles because no stylesheet is
  // guaranteed to have loaded before the Vue app mounts.
  const style =
    'position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;' +
    'gap:16px;font:14px system-ui;color:#9aa4b8;background:#0e1017;';
  document.getElementById('app')?.insertAdjacentHTML('beforeend', html.replace('<div ', `<div style="${style}" `));
};

/**
 * On Android the WebView and the embedded Node backend start in parallel
 * (unlike desktop, where Fastify is up before any window exists), so the
 * SPA must wait for the backend before mounting. Resolves once
 * /api/v1/system/health answers, replaces the boot DOM with a retry page
 * and throws when the backend never comes up.
 */
export const ensureBackendReady = async (): Promise<void> => {
  bootStatus('<div class="boot-status">加载中 / Loading…</div>');

  const deadline = Date.now() + BOOT_TIMEOUT_MS;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(HEALTH_URL, { signal: AbortSignal.timeout(2_000) });
      const body = await res.json();
      if (res.ok && body?.code === 0) return;
    } catch {
      // backend not up yet — keep polling
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }

  bootStatus(
    '<div class="boot-error">后台服务启动失败 / Backend failed to start' +
      '<button type="button" style="padding:8px 24px;font-size:15px" onclick="location.reload()">重试 / Retry</button></div>',
  );
  throw new Error(`embedded backend not healthy: ${HEALTH_URL}`);
};

/**
 * The Android status/navigation bars are painted by the native window, not
 * the WebView, so the resolved theme must be forwarded to the shell's
 * `zyfunNative` bridge. Absent on desktop and in the browser — no-op there.
 */
export const setSystemBarTheme = (isDark: boolean): void => {
  (window as any).zyfunNative?.setThemeMode?.(isDark);
};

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

  // Apply the theme before the Vue app mounts so a returning user with an
  // explicit light choice never sees a dark flash. "system" (the default)
  // still resolves to the cinema-dark look on mobile — displayTheme keeps
  // that rule. The setting store persists to localStorage before the
  // backend fetch replaces it.
  let bootTheme = 'dark';
  try {
    const persisted = JSON.parse(localStorage.getItem('setting') || 'null');
    if (persisted?.theme === 'light') bootTheme = 'light';
  } catch {
    // corrupted localStorage — fall back to dark
  }
  document.documentElement.setAttribute('theme-mode', bootTheme);
  setSystemBarTheme(bootTheme === 'dark');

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

// UTF-8-safe base64 — export payloads are JSON with non-latin1 chars and
// btoa() alone chokes on those. Chunked because String.fromCharCode is
// variadic and export files can exceed its argument limit.
const utf8ToBase64 = (text: string): string => {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const CHUNK_SIZE = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK_SIZE) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK_SIZE));
  }
  return btoa(binary);
};

/**
 * Mobile counterpart of the Electron save dialog in FILE_SELECT_FILE_WRITE:
 * hands the payload to the zyfunNative bridge, which opens the system SAF
 * create-document picker and writes the bytes to the chosen location. The
 * native side reports back through the fixed window.__zyfunSaveDone
 * callback — one save at a time, like the single-shot desktop dialog.
 * Resolves false when the bridge is missing or the user cancels.
 */
export const saveMobileFile = (name: string, text: string): Promise<boolean> =>
  new Promise((resolve) => {
    const native = (window as any).zyfunNative;
    if (!native?.saveFile) {
      resolve(false);
      return;
    }

    (window as any).__zyfunSaveDone = (ok: boolean): void => {
      delete (window as any).__zyfunSaveDone;
      resolve(ok);
    };

    native.saveFile(name, utf8ToBase64(text));
  });
