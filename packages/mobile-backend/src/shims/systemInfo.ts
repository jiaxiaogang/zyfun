import os from 'node:os';
import process from 'node:process';

import { APP_NAME, APP_VERSION } from '@shared/config/appInfo';
import type { IArch, IPlatform, ISystemInfo } from '@shared/types/systemInfo';

/**
 * Mobile shim for src/main/utils/systemInfo.ts.
 *
 * Same export surface; drops the electron (`app.isPackaged`) and
 * macos-release touch points. nodejs-mobile reports
 * `process.platform === 'android'`, which maps to 'unknown' in the
 * desktop IPlatform union — every desktop-specific check stays false,
 * and getSystemInfo() reports Android explicitly for the User-Agent.
 */
export const platform: IPlatform = (() => {
  const plat = process.platform as NodeJS.Platform | 'ohos' | 'openharmony' | 'harmonyos';
  if (plat === 'win32') return 'win32';
  if (plat === 'darwin') return 'darwin';
  if (plat === 'linux') return 'linux';
  if (plat === 'ohos' || plat === 'openharmony' || plat === 'harmonyos') return 'ohos';
  return 'unknown';
})();

export const release: string = os.release();

export const arch: IArch = (() => {
  const a = process.arch as NodeJS.Architecture;
  if (a === 'x64') return 'x86_64';
  if (a === 'ia32') return 'x86_32';
  if (a === 'arm64') return 'arm_64';
  if (a === 'arm') return 'arm_32';
  if (a === 'mips' || a === 'mipsel') return 'mips';
  if (a === 'loong64') return 'loong_64';
  if (a === 'riscv64') return 'riscv_64';
  return 'unknown';
})();

export const isMacOS: boolean = platform === 'darwin';
export const isWindows: boolean = platform === 'win32';
export const isLinux: boolean = platform === 'linux';
export const isOhOS: boolean = platform === 'ohos';

export const isMacOSTahoe: boolean = false;
export const isWindows11: boolean = false;
export const isWindows22H2: boolean = false;

export const isElectron: boolean = false;
export const isDev: boolean = process.env.NODE_ENV === 'development';
export const isProd: boolean = process.env.NODE_ENV === 'production';
export const isPortable: boolean = false;
export const isPackaged: boolean = true;

export const delimiter = isWindows ? '\\' : '/';
export const linebreak = isWindows ? '\r\n' : '\n';

/**
 * Get system information
 * @returns {ISystemInfo} Complete system information object
 */
export function getSystemInfo(): ISystemInfo {
  return {
    platform,
    arch,
    release,
    osString: `Android ${os.release().split('-')[0] || ''}`.trim(),
  };
}

/**
 * Generate User-Agent string based on user system data
 * @returns {string} Dynamically generated User-Agent string
 */
export function generateUserAgent(): string {
  const systemInfo = getSystemInfo();
  const ua = `Mozilla/5.0 (${systemInfo.osString}; ${systemInfo.arch}) AppleWebKit/537.36 (KHTML, like Gecko) ${APP_NAME}/${APP_VERSION} Chrome/124.0.0.0 Safari/537.36`;
  return ua;
}

export default {
  isElectron,
  isWindows,
  isLinux,
  isMacOS,
  isOhOS,
  isDev,
  isProd,
  isPackaged,
  isPortable,
  delimiter,
  platform,
  getSystemInfo,
  generateUserAgent,
};
