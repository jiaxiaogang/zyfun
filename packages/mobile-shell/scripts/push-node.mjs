import { execSync } from 'node:child_process';
import { existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Fast debug channel: push the assembled `www/nodejs` project straight
 * into the debug app's private filesDir — no APK rebuild, no reinstall.
 *
 * The capacitor-nodejs plugin only re-extracts the project from APK
 * assets when the app package was updated, so files placed here win on
 * the next engine start. Requires a debuggable build (`run-as`).
 *
 * Usage: node scripts/push-node.mjs [-s <adb-serial>]
 */
const args = process.argv.slice(2);
const serialIdx = args.indexOf('-s');
const serial = serialIdx >= 0 ? args[serialIdx + 1] : null;

const shellDir = fileURLToPath(new URL('..', import.meta.url));
const nodeDir = join(shellDir, 'www', 'nodejs');
const APP_ID = 'com.github.zyfun';
const TARGET = 'files/nodejs/public';
const adb = (cmd) =>
  execSync(`adb ${serial ? `-s ${serial}` : ''} shell ${cmd}`, {
    encoding: 'utf8',
    stdio: ['pipe', 'pipe', 'inherit'],
  });

if (!existsSync(join(nodeDir, 'package.json'))) {
  console.error('[push-node] www/nodejs not assembled — run scripts/sync-node.mjs first');
  process.exit(1);
}

console.log('[push-node] clearing old project …');
adb(`run-as ${APP_ID} rm -rf ${TARGET}`);
adb(`run-as ${APP_ID} mkdir -p ${TARGET}`);

console.log('[push-node] streaming www/nodejs -> device (tar over adb stdin) …');
// Single remote command — nested `sh -c` quoting proved unreliable.
execSync(
  `tar -C "${nodeDir}" -cf - . | adb ${serial ? `-s ${serial}` : ''} shell run-as ${APP_ID} tar -xf - -C ${TARGET}`,
  { stdio: ['pipe', 'inherit', 'inherit'] },
);

const localSize = statSync(join(nodeDir, 'dist', 'main.mjs')).size;
const remoteSize = Number(adb(`run-as ${APP_ID} stat -c %s ${TARGET}/dist/main.mjs`).trim());
if (remoteSize !== localSize) {
  console.error(`[push-node] push failed: main.mjs size mismatch local=${localSize} device=${remoteSize}`);
  process.exit(1);
}

console.log('[push-node] restarting app …');
adb(`am force-stop ${APP_ID}`);
adb(`am start -n ${APP_ID}/.MainActivity`);
console.log('[push-node] done');
