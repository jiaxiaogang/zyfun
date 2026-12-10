import type { CapacitorConfig } from '@capacitor/cli';

/**
 * M0 POC shell configuration.
 *
 * - webDir `www` holds both the WebView UI and the embedded Node project at
 *   `www/nodejs` (the capacitor-nodejs plugin packs it from APK assets
 *   `public/nodejs` into `<filesDir>/nodejs/public` at start).
 * - `startMode: 'manual'` so the WebView controls engine startup explicitly
 *   (NodeJS.start) and can surface startup errors in the POC UI.
 */
const config: CapacitorConfig = {
  appId: 'fun.zy.mobile.poc',
  appName: 'zyfun-mobile-poc',
  webDir: 'www',
  // Keep the http scheme: the app fetches cleartext http://127.0.0.1:9978,
  // which WebView would block as mixed content from an https:// origin.
  server: {
    androidScheme: 'http',
  },
  plugins: {
    CapacitorNodeJS: {
      nodeDir: 'nodejs',
      startMode: 'manual',
    },
  },
};

export default config;
