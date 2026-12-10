import { build } from 'esbuild';

/**
 * Bundle the mobile backend into self-contained ESM files.
 *
 * - One bundle per entry (splitting: false) so worker files can be loaded
 *   by path at runtime (workerpool / worker_threads).
 * - `import.meta.env.VITE_*` values are injected via `define`, mirroring
 *   the electron-vite environment contract that the shared code expects.
 */
await build({
  entryPoints: ['src/poc/main.ts', 'src/poc/workers/syncWorker.ts', 'src/poc/workers/poolWorker.ts'],
  outdir: 'dist',
  bundle: true,
  platform: 'node',
  target: 'node24',
  format: 'esm',
  splitting: false,
  sourcemap: true,
  outExtension: { '.js': '.mjs' },
  define: {
    'import.meta.env.MODE': '"production"',
    'import.meta.env.PROD': 'true',
    'import.meta.env.DEV': 'false',
    'import.meta.env.VITE_MOBILE': '"1"',
    'import.meta.env.VITE_API_PORT': '"9978"',
    'import.meta.env.VITE_API_URL': '"http://127.0.0.1:9978"',
    'import.meta.env.VITE_API_URL_PREFIX': '"/api"',
  },
  banner: {
    // CJS interop safety net: some bundled deps may call `require` at runtime
    js: [
      "import { createRequire as __createRequire } from 'node:module';",
      'const require = __createRequire(import.meta.url);',
    ].join('\n'),
  },
});

console.log('[mobile-backend] build done -> dist/');
