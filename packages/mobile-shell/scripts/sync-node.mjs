import { cpSync, existsSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Copy the built mobile-backend bundle into the shell's embedded Node
 * project directory (`www/nodejs/dist`), which `npx cap sync` packs into
 * APK assets. Kept as a script (not part of the backend build) so the two
 * packages stay independently buildable.
 */
const shellDir = fileURLToPath(new URL('..', import.meta.url));
const backendDist = join(shellDir, '..', 'mobile-backend', 'dist');
const nodeDist = join(shellDir, 'www', 'nodejs', 'dist');

if (!existsSync(backendDist)) {
  console.error('[sync-node] mobile-backend dist not found — run `pnpm --filter @zy/mobile-backend build` first');
  process.exit(1);
}

rmSync(nodeDist, { recursive: true, force: true });
cpSync(backendDist, nodeDist, { recursive: true });

// POC artifacts from the desktop run, not needed on device (the device run
// writes its own copies into the project dir at runtime).
rmSync(join(nodeDist, 'poc-drizzle.db'), { force: true });
rmSync(join(nodeDist, 'capabilities.json'), { force: true });

const files = readdirSync(nodeDist);
console.log('[sync-node] copied', files.join(', '));
