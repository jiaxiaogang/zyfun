import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

/**
 * Fast debug iteration channel for the iOS simulator — the counterpart of
 * scripts/push-node.mjs (Android tar-over-adb). The simulator app container
 * is just a host directory, so the nodejs project is rsync'ed in place
 * directly; no asset re-extraction involved (NodeRunner skips an existing
 * project). Restarts the app afterwards so the engine reloads the files.
 *
 * The sim must already be booted (`xcrun simctl boot "iPhone 17"` or via the
 * Simulator app) and the app installed at least once.
 */

const BUNDLE_ID = 'com.github.zyfun';
const shellDir = new URL('..', import.meta.url).pathname;
const wwwNodejs = join(shellDir, 'www', 'nodejs');

const simctl = (...args) => execFileSync('xcrun', ['simctl', ...args], { encoding: 'utf8' }).trim();

if (!existsSync(join(wwwNodejs, 'package.json'))) {
  console.error('[push-node-ios] www/nodejs not assembled — run `pnpm sync:node` first');
  process.exit(1);
}

let container;
try {
  container = simctl('get_app_container', 'booted', BUNDLE_ID, 'data');
} catch {
  console.error('[push-node-ios] app not installed / sim not booted — run `pnpm ios:launch` once first');
  process.exit(1);
}

// App Support path inside the sandbox container (matches NodeRunner's
// ZYFUN_FILES_DIR: <data>/Library/Application Support/zyfun).
const dest = `${container}/Library/Application Support/zyfun/nodejs`;

const restart = process.env.PUSH_NO_RESTART !== '1';
if (restart) {
  try {
    simctl('terminate', 'booted', BUNDLE_ID);
  } catch {
    // not running — fine
  }
}

console.log(`[push-node-ios] rsyncing www/nodejs -> ${dest}`);
execFileSync('rsync', ['-a', '--delete', '--exclude', '.DS_Store', `${wwwNodejs}/`, dest]);

if (restart) {
  console.log('[push-node-ios] launching app');
  simctl('launch', 'booted', BUNDLE_ID);
}
console.log('[push-node-ios] done');
