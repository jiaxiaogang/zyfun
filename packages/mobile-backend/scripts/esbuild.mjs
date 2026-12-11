import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { build } from 'esbuild';

/**
 * Bundle the mobile backend into self-contained files for nodejs-mobile.
 *
 * - Main server bundle: ESM `.mjs` (one bundle per entry, no splitting,
 *   so worker files can be located by path at runtime).
 * - t3 worker bundles: CJS `.js` with the exact file names the desktop
 *   electron-vite build produces — t3Drpy/t3Catopen locate them via
 *   `join(import.meta.dirname, 'film_cms_adapter_t3_*_worker.js')`, so
 *   the names must match and they must sit next to main.mjs.
 * - `tsconfig.json` drives the alias-swap: the paths map redirects the
 *   electron touch points (path/systemInfo/ConfigManager/...) to
 *   src/shims/*, desktop code stays untouched.
 * - Modules the desktop imports *relatively* (routes glob / migrations
 *   glob / libsql driver) can't go through tsconfig paths — the swap
 *   plugin below rewrites them by resolved absolute path.
 * - `import.meta.env.VITE_*` values are injected via `define`, mirroring
 *   the electron-vite environment contract that the shared code expects.
 */

const PKG_DIR = path.dirname(fileURLToPath(import.meta.url)); // packages/mobile-backend/scripts
const ROOT = path.resolve(PKG_DIR, '../../..');
const SHIMS = path.resolve(PKG_DIR, '../src/shims');

const T3_DRPY_DIR = 'src/main/services/FastifyService/routes/v1/film/cms/adapter/t3Drpy';
const T3_CATOPEN_DIR = 'src/main/services/FastifyService/routes/v1/film/cms/adapter/t3Catopen';

/**
 * Single source of truth for desktop→shim swaps at bundle time.
 *
 * tsconfig `paths` handles bare specifiers (also drives tsgo), but
 * relative specifiers bypass `paths` — e.g. utils/file.ts imports
 * `./path`. This plugin intercepts every shim target by its resolved
 * absolute path, regardless of how it was imported.
 */
const DESKTOP_SRC = path.resolve(ROOT, 'src/main');
const SWAPS = [
  ['services/FastifyService/routes/index.ts', 'routes.ts'],
  ['services/DbService/migrations/index.ts', 'migrations.ts'],
  ['services/DbService/driver.ts', 'driver.ts'],
  ['utils/path.ts', 'path.ts'],
  ['utils/systemInfo.ts', 'systemInfo.ts'],
  ['services/ConfigManager.ts', 'configManager.ts'],
  ['services/AppLocale.ts', 'appLocale.ts'],
  ['services/FileStorage.ts', 'fileStorage.ts'],
  ['services/ProxyManager/index.ts', 'proxyManager.ts'],
  ['services/CdpElectron.ts', 'cdpElectron.ts'],
  ['services/LoggerService.ts', 'logger.ts'],
];

const swapPlugin = {
  name: 'mobile-swap',
  setup(build) {
    const swaps = Object.fromEntries(
      SWAPS.map(([desktop, shim]) => [path.join(DESKTOP_SRC, desktop), path.join(SHIMS, shim)]),
    );
    build.onResolve({ filter: /.*/ }, (args) => {
      if (!args.path.startsWith('.') && !path.isAbsolute(args.path)) return null;
      // esbuild hands relative imports over unextended (`./path`), it
      // appends extensions itself after resolution — probe candidates.
      const base = path.resolve(path.dirname(args.importer), args.path);
      for (const candidate of [base, `${base}.ts`, `${base}.tsx`, `${base}.js`, path.join(base, 'index.ts')]) {
        const swap = swaps[candidate];
        if (swap) return { path: swap };
      }
      return null;
    });
  },
};

const common = {
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  target: 'node24',
  sourcemap: true,
  tsconfig: './tsconfig.json',
  // npminstall's npm machinery (pacote/@npmcli/*) does load-time
  // require.resolve of optional tooling (node-gyp) — it cannot be
  // flattened into a bundle. Keep it external; the runtime resolves it
  // from a real node_modules next to the entry (shipped by the shell).
  external: ['npminstall'],
  alias: {
    // Belt and suspenders: the tsconfig paths map covers it too.
    electron: './src/shims/electron.ts',
    // One drizzle copy in the bundle: desktop sources resolve the bare
    // `drizzle-orm` to the root 0.45 (libsql flavor), while the mobile
    // shim's node-sqlite driver needs the rc release. Prefix-mapping the
    // whole package to mobile-backend's rc keeps runtime API/identity
    // consistent (the shim's type boundary is `as unknown as IOrm`).
    'drizzle-orm': path.resolve(PKG_DIR, '../node_modules/drizzle-orm'),
  },
  plugins: [swapPlugin],
  define: {
    'import.meta.env.MODE': '"production"',
    'import.meta.env.PROD': 'true',
    'import.meta.env.DEV': 'false',
    'process.env.NODE_ENV': '"production"',
    'import.meta.env.VITE_MOBILE': '"1"',
    'import.meta.env.VITE_API_PORT': '"9978"',
    'import.meta.env.VITE_API_URL': '"http://127.0.0.1:9978"',
    'import.meta.env.VITE_API_URL_PREFIX': '"/api"',
  },
};

// ESM bundles: the backend server plus the POC harness (which doubles as
// a desktop-runnable smoke test of the same bundling pipeline).
await build({
  ...common,
  entryPoints: [
    { in: path.resolve(PKG_DIR, '../src/index.ts'), out: 'main' },
    { in: path.resolve(PKG_DIR, '../src/poc/main.ts'), out: 'poc/main' },
    // Workers must sit under poc/ — the harness resolves them relative to
    // its own bundle location (import.meta.url), i.e. dist/poc/workers/.
    { in: path.resolve(PKG_DIR, '../src/poc/workers/syncWorker.ts'), out: 'poc/workers/syncWorker' },
    { in: path.resolve(PKG_DIR, '../src/poc/workers/poolWorker.ts'), out: 'poc/workers/poolWorker' },
  ],
  format: 'esm',
  splitting: false,
  outExtension: { '.js': '.mjs' },
  banner: {
    // CJS interop safety net: bundled CJS deps (npminstall→pacote etc.)
    // call `require`/`__dirname`/`__filename` at module load. They only
    // need to not throw at load; path-dependent uses (lifecycle scripts)
    // stay disabled on mobile.
    js: [
      "import { createRequire as __createRequire } from 'node:module';",
      "import { dirname as __dirname_fn } from 'node:path';",
      "import { fileURLToPath as __fileURLToPath } from 'node:url';",
      'const require = __createRequire(import.meta.url);',
      'const __filename = __fileURLToPath(import.meta.url);',
      'const __dirname = __dirname_fn(__filename);',
    ].join('\n'),
  },
});

// CJS worker bundles for the two film cms adapters (workerpool thread
// workers; Node loads bare `.js` as CommonJS).
await build({
  ...common,
  entryPoints: [
    { in: path.resolve(ROOT, T3_DRPY_DIR, 'worker.ts'), out: 'film_cms_adapter_t3_drpy_worker' },
    { in: path.resolve(ROOT, T3_CATOPEN_DIR, 'worker.ts'), out: 'film_cms_adapter_t3_catopen_worker' },
  ],
  format: 'cjs',
});

console.log('[mobile-backend] build done -> dist/');
