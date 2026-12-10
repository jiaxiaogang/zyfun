import { Buffer } from 'node:buffer';
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Swap the hampoelz plugin's bundled Node.js v18 runtime for the digidem
 * nodejs-mobile v24 build (full flavor: ICU + node:sqlite + full unicode
 * property regex support — all hard requirements for the zyfun backend).
 *
 * Idempotent: exits early when the plugin already ships v24. Run after every
 * `pnpm install` (wired as the package postinstall hook) because pnpm
 * restores the pristine tgz contents into node_modules.
 *
 * Source: https://github.com/digidem/nodejs-mobile/releases (v24.20.0-0),
 * downloaded through gh-proxy.com because github release assets are
 * unreachable from this network.
 */

const DIGIDEM_VERSION = 'v24.20.0-0';
const DOWNLOAD_URL = `https://gh-proxy.com/https://github.com/digidem/nodejs-mobile/releases/download/${DIGIDEM_VERSION}/nodejs-mobile-android-${DIGIDEM_VERSION.replace('v', '')}.zip`;
const CACHE_ZIP = join(
  process.env.HOME ?? '',
  '.cache',
  'zyfun-mobile',
  `nodejs-mobile-android-${DIGIDEM_VERSION.replace('v', '')}.zip`,
);

const shellDir = fileURLToPath(new URL('..', import.meta.url));
const pluginDir = join(shellDir, 'node_modules', 'capacitor-nodejs', 'android', 'libnode');

const installedMajor = (() => {
  try {
    const header = readFileSync(join(pluginDir, 'include', 'node', 'node_version.h'), 'utf8');
    return Number(header.match(/#define NODE_MAJOR_VERSION (\d+)/)?.[1]);
  } catch {
    return 0;
  }
})();

if (installedMajor === 0) {
  console.error('[patch-runtime] capacitor-nodejs not found in node_modules — run pnpm install first');
  process.exit(1);
}

const swapBinaries = installedMajor < 24;
if (swapBinaries) {
  console.log(`[patch-runtime] swapping libnode v${installedMajor} -> digidem ${DIGIDEM_VERSION}`);
} else {
  console.log(`[patch-runtime] libnode v${installedMajor} already in place — skipping download`);
}

const downloadCache = async () => {
  if (existsSync(CACHE_ZIP)) {
    console.log(`[patch-runtime] using cached ${CACHE_ZIP}`);
    return;
  }
  mkdirSync(join(CACHE_ZIP, '..'), { recursive: true });
  console.log(`[patch-runtime] downloading ${DOWNLOAD_URL} …`);
  const res = await fetch(DOWNLOAD_URL);
  if (!res.ok) throw new Error(`download failed: HTTP ${res.status}`);
  writeFileSync(CACHE_ZIP, Buffer.from(await res.arrayBuffer()));
  console.log(`[patch-runtime] cached to ${CACHE_ZIP} (${Math.round(statSync(CACHE_ZIP).size / 1048576)} MB)`);
};

await downloadCache();

const unzipTo = async (destDir) => {
  rmSync(destDir, { recursive: true, force: true });
  mkdirSync(destDir, { recursive: true });
  execFileSync('unzip', ['-o', '-q', CACHE_ZIP, '-d', destDir]);
};

if (swapBinaries) {
  const tmp = join(shellDir, 'node_modules', '.digidem-v24');
  await unzipTo(tmp);

  // The release zip root contains bin/<abi>/libnode.so and include/node —
  // identical layout to the plugin's libnode dir, so it is a drop-in swap.
  cpSync(join(tmp, 'bin'), join(pluginDir, 'bin'), { recursive: true, force: true });
  rmSync(join(pluginDir, 'include'), { recursive: true, force: true });
  cpSync(join(tmp, 'include'), join(pluginDir, 'include'), { recursive: true, force: true });
  rmSync(tmp, { recursive: true, force: true });
}

// v1 ships arm64-v8a only (Android 10+ scope); building the other ABIs would
// require their libnode binaries to be packaged too.
const gradleFile = join(shellDir, 'node_modules', 'capacitor-nodejs', 'android', 'build.gradle');
let gradle = readFileSync(gradleFile, 'utf8');
gradle = gradle.replace(/abiFilters [^\n]+/, 'abiFilters "arm64-v8a"');
writeFileSync(gradleFile, gradle);

// V8 13.6 headers (node 24) require C++20; the plugin's CMakeLists predates
// that and relies on the toolchain default (gnu++17).
const cmakeFile = join(shellDir, 'node_modules', 'capacitor-nodejs', 'android', 'CMakeLists.txt');
let cmake = readFileSync(cmakeFile, 'utf8');
if (!cmake.includes('CMAKE_CXX_STANDARD')) {
  cmake = cmake.replace(
    'cmake_minimum_required(VERSION 3.4.1)',
    ['cmake_minimum_required(VERSION 3.4.1)', 'set(CMAKE_CXX_STANDARD 20)', 'set(CMAKE_CXX_STANDARD_REQUIRED ON)'].join(
      '\n',
    ),
  );
  writeFileSync(cmakeFile, cmake);
}

// Skip the unconditional per-start asset re-extraction: the stock plugin
// re-copies the whole node project from APK assets on EVERY engine start
// (only the delete is update-gated), which costs ~50MB of copying per
// launch and stomps files pushed by scripts/push-node.mjs. With the patch,
// an existing, non-updated install keeps its extracted project — app
// updates still trigger a fresh extract via the isAppUpdated() branch.
const nodeJsJava = join(
  shellDir,
  'node_modules',
  'capacitor-nodejs',
  'android',
  'src',
  'main',
  'java',
  'net',
  'hampoelz',
  'capacitor',
  'nodejs',
  'CapacitorNodeJS.java',
);
let java = readFileSync(nodeJsJava, 'utf8');
if (!java.includes('[zyfun patch]')) {
  java = java.replace(
    'private boolean copyNodeProjectFromAPK(String projectDir, String projectPath, String modulesPath) {',
    [
      'private boolean copyNodeProjectFromAPK(String projectDir, String projectPath, String modulesPath) {',
      '        // [zyfun patch] An existing project of an un-updated app is kept as-is:',
      '        // avoids re-copying ~50MB of assets on every start and lets',
      '        // scripts/push-node.mjs overwrite the extracted project for fast',
      '        // debug iteration.',
      '        if (FileOperations.ExistsPath(projectPath) && !isAppUpdated()) {',
      '            return true;',
      '        }',
    ].join('\n'),
  );
  writeFileSync(nodeJsJava, java);
}

console.log('[patch-runtime] done: libnode v24, abiFilters arm64-v8a, cmake C++20, asset-copy skip patch');
