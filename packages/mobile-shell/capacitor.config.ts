import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Android shell configuration.
 *
 * - webDir `www` holds both the WebView UI (renderer mobile build) and the
 *   embedded Node project at `www/nodejs` (the capacitor-nodejs plugin
 *   packs it from APK assets `public/nodejs` into `<filesDir>/nodejs/public`
 *   at start).
 * - `startMode: 'manual'`: the engine is started natively by MainActivity
 *   (Kotlin) so it can inject ZYFUN_FILES_DIR / ZYFUN_LOCALE and survive
 *   WebView failures — never via the plugin's JS API.
 */
const config: CapacitorConfig = {
  appId: 'com.github.zyfun',
  appName: 'zyfun',
  webDir: 'www',
  // Keep the http scheme: the app fetches cleartext http://127.0.0.1:9978,
  // which WebView would block as mixed content from an https:// origin.
  // iOS mirrors the same rationale via iosScheme + ATS (Info.plist).
  server: {
    androidScheme: 'http',
    iosScheme: 'http',
  },
  plugins: {
    CapacitorNodeJS: {
      nodeDir: 'nodejs',
      startMode: 'manual',
    },
    // The renderer ships `viewport-fit=cover`; the hint tells the built-in
    // SystemBars plugin before first paint so it skips its native WebView
    // padding from the very first frame (no layout shift) and passes the
    // safe areas to CSS. Requires WebView >= 140 for the env() fix; older
    // WebViews silently fall back to the native padding.
    SystemBars: {
      initialViewportFitValueHint: 'cover',
    },
  },
};

export default config;
