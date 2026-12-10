/**
 * Mobile tripwire stub for the electron module.
 *
 * The alias-swap shims cover every known electron touch point of the
 * mobile bundle. This module catches anything that slips through: the
 * bundle typechecks against it, and any runtime *use* throws with a
 * clear message instead of crashing the embedded runtime obscurely.
 */

export interface ProxyConfig {
  mode: 'direct' | 'system' | 'fixed_servers' | 'pac_script' | 'auto_detect';
  proxyRules?: string;
  proxyBypassRules?: string;
  pacScript?: string;
}

const message = (symbol: string, prop: string | symbol): Error =>
  new Error(`[mobile] electron.${symbol}.${String(prop)} is not available in the embedded runtime`);

const stub = (symbol: string): any =>
  new Proxy(function () {}, {
    get: (_target, prop) => {
      if (prop === 'then' || prop === Symbol.toPrimitive) return undefined;
      return () => {
        throw message(symbol, prop);
      };
    },
    apply: () => {
      throw message(symbol, '()');
    },
    set: () => {
      throw message(symbol, '[set]');
    },
  });

export const app = stub('app');
export const BrowserWindow = stub('BrowserWindow');
export const ipcMain = stub('ipcMain');
export const ipcRenderer = stub('ipcRenderer');
export const dialog = stub('dialog');
export const shell = stub('shell');
export const session = stub('session');
export const net = stub('net');
export const protocol = stub('protocol');
export const crashReporter = stub('crashReporter');
export const nativeTheme = stub('nativeTheme');
export const screen = stub('screen');
export const Menu = stub('Menu');
export const Tray = stub('Tray');
export const Notification = stub('Notification');
export const globalShortcut = stub('globalShortcut');
export const webContents = stub('webContents');
export const powerMonitor = stub('powerMonitor');
export const clipboard = stub('clipboard');
export const contextBridge = stub('contextBridge');

export default { app, BrowserWindow, ipcMain, dialog, shell, session };
