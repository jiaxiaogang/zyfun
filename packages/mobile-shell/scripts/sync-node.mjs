import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Assemble `www/nodejs` — the embedded Node project the capacitor-nodejs
 * plugin packs into APK assets (`public/nodejs`) and extracts to
 * `<filesDir>/nodejs/public` at engine start:
 *
 * 1. copy the built mobile-backend bundle into `www/nodejs/dist`
 * 2. write the project manifest (the renderer build empties `www/`
 *    wholesale, so nothing under `www/nodejs` can be hand-maintained)
 * 3. materialize the runtime `node_modules` of the bundle's single
 *    external dependency (npminstall). pnpm's symlink tree dies in APK
 *    assets / adb push, so each package is resolved to its real store
 *    directory and copied dereferenced under `www/nodejs/node_modules`.
 *
 * Kept as a script (not part of the backend build) so the two packages
 * stay independently buildable.
 */
const shellDir = fileURLToPath(new URL('..', import.meta.url));
const rootDir = join(shellDir, '..', '..');
const backendDist = join(shellDir, '..', 'mobile-backend', 'dist');
const nodeDir = join(shellDir, 'www', 'nodejs');
const nodeDist = join(nodeDir, 'dist');
const nodeModules = join(nodeDir, 'node_modules');
const rootNodeModules = join(rootDir, 'node_modules');

if (!existsSync(backendDist)) {
  console.error('[sync-node] mobile-backend dist not found — run `pnpm --filter @zy/mobile-backend build` first');
  process.exit(1);
}

// 1. backend bundle -----------------------------------------------------------------
rmSync(nodeDist, { recursive: true, force: true });
cpSync(backendDist, nodeDist, { recursive: true });

// Desktop-run artifacts and dead weight on device: the smoke POC bundle,
// sourcemaps (stack traces don't consume them without --enable-source-maps)
// and the smoke sqlite file (the device run creates its own database).
// The poc/ harness can be kept for device matrix runs (ZYFUN_ENTRY pointing
// at poc/main.mjs via the launcher env) — set SYNC_NODE_INCLUDE_POC=1.
rmSync(join(nodeDist, 'poc-drizzle.db'), { force: true });
rmSync(join(nodeDist, 'capabilities.json'), { force: true });
if (process.env.SYNC_NODE_INCLUDE_POC !== '1') {
  rmSync(join(nodeDist, 'poc'), { recursive: true, force: true });
}
for (const file of readdirSync(nodeDist)) {
  if (file.endsWith('.map')) rmSync(join(nodeDist, file), { force: true });
}

// 2. project manifest ---------------------------------------------------------------
// `main` is the entry the capacitor-nodejs plugin launches; the layout
// must stay in sync with scripts/esbuild.mjs (main.mjs at dist root).
const manifest = {
  name: 'zyfun-nodejs-project',
  version: '0.0.1',
  private: true,
  type: 'module',
  main: 'dist/main.mjs',
  description: 'Embedded Node project assembled by scripts/sync-node.mjs — do not edit.',
};
writeFileSync(join(nodeDir, 'package.json'), `${JSON.stringify(manifest, null, 2)}\n`);

// 3. runtime node_modules for npminstall --------------------------------------------
// Node resolves bare imports by walking `node_modules` up from the
// importing file, so the closure lands at `www/nodejs/node_modules`
// (sibling of dist/). The walk mimics that resolution: a package's own
// dependencies are resolved from its real directory, which in the pnpm
// store layout finds them among the sibling links in `.pnpm/<pkg>/node_modules`.
const rootNodeModulesReal = realpathSync(rootNodeModules);

const readPackageJson = (dir) => {
  try {
    return JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
  } catch {
    return {};
  }
};

/** Resolve a dependency name from `fromDir` the way Node walks up. */
const resolveDep = (fromDir, name) => {
  let dir = fromDir;
  while (true) {
    const candidate = join(dir, 'node_modules', name);
    if (existsSync(candidate)) return realpathSync(candidate);
    const parent = dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
};

const collected = new Map(); // name -> real store dir
const queue = [{ name: 'npminstall', from: rootNodeModulesReal }];
while (queue.length > 0) {
  const { name, from } = queue.pop();
  if (collected.has(name)) continue;

  const dir = resolveDep(from, name);
  if (!dir) {
    console.warn(`[sync-node] dependency not found: ${name} (required by ${from})`);
    continue;
  }

  collected.set(name, dir);

  const pkg = readPackageJson(dir);
  const deps = { ...pkg.dependencies, ...pkg.optionalDependencies };
  for (const dep of Object.keys(deps)) {
    if (!collected.has(dep)) queue.push({ name: dep, from: dir });
  }
}

rmSync(nodeModules, { recursive: true, force: true });
for (const [name, dir] of collected) {
  const dest = join(nodeModules, name);
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(dir, dest, { recursive: true });
}

const files = readdirSync(nodeDir);
console.log(`[sync-node] assembled www/nodejs: ${files.join(', ')} (${collected.size} packages in node_modules)`);
