import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { APP_DATABASE_PATH } from '@main/utils/path';
import { generateUserAgent } from '@main/utils/systemInfo';
import { PROXY_TYPE } from '@shared/config/setting';
import type { ITheme } from '@shared/config/theme';
import { THEME } from '@shared/config/theme';
import type { ILang } from '@shared/locales';
import { isHttp, isPositiveFiniteNumber, isValidUa } from '@shared/modules/validate';

import type { ProxyConfig } from './electron';

/**
 * Mobile shim for src/main/services/ConfigManager.ts.
 *
 * electron-store is replaced by a plain config.json in APP_DATABASE_PATH —
 * same flat `{ key: value }` layout, so config files stay interchangeable
 * between desktop and mobile.
 */

export enum IStore {
  THEME = 'theme',
  ZOOM = 'zoom',
  LANG = 'lang',
  DNS = 'dns',
  HARDWARE_ACCELERATION = 'hardwareAcceleration',
  TIMEOUT = 'timeout',
  UA = 'ua',
  DEBUG = 'debug',
  PROXY = 'proxy',
}

export type IStoreKey = `${IStore}`;

export const STORE_KEYS: IStoreKey[] = Object.values(IStore);

class JsonStore {
  private readonly file: string;
  private cache: Record<string, unknown>;

  constructor(cwd: string, name: string) {
    mkdirSync(cwd, { recursive: true });
    this.file = join(cwd, `${name}.json`);

    try {
      this.cache = existsSync(this.file)
        ? (JSON.parse(readFileSync(this.file, 'utf-8')) as Record<string, unknown>)
        : {};
    } catch {
      this.cache = {};
    }
  }

  public set(key: string, value: unknown): void {
    this.cache[key] = value;
    writeFileSync(this.file, JSON.stringify(this.cache, null, 2));
  }

  public get<T>(key: string, defaultValue?: T): T {
    return key in this.cache ? (this.cache[key] as T) : (defaultValue as T);
  }
}

export class ConfigManager {
  private store: JsonStore;

  constructor() {
    this.store = new JsonStore(APP_DATABASE_PATH, 'config');
  }

  public get theme(): ITheme {
    const val = this.get(IStore.THEME, 'system');
    return ([THEME.LIGHT, THEME.DARK, THEME.SYSTEM] as ITheme[]).includes(val) ? val : 'system';
  }

  public get lang(): ILang {
    return this.get(IStore.LANG, 'system');
  }

  public get zoom(): number {
    const val = this.get(IStore.ZOOM, 1);
    return isPositiveFiniteNumber(val) ? val : 1;
  }

  public get dns(): string {
    const val = this.get(IStore.DNS, '');
    return isHttp(val, true) ? val : '';
  }

  public get hardwareAcceleration(): boolean {
    return !!this.get(IStore.HARDWARE_ACCELERATION, true);
  }

  public get timeout(): number {
    const val = this.get(IStore.TIMEOUT, 10 * 1000);
    return isPositiveFiniteNumber(val) ? val : 10 * 1000;
  }

  public get ua(): string {
    const val = this.get(IStore.UA, generateUserAgent());
    return isValidUa(val) ? val : generateUserAgent();
  }

  public get debug(): boolean {
    return !!this.get(IStore.DEBUG, false);
  }

  public get proxy(): ProxyConfig {
    const { type, url: proxy, bypass } = this.get(IStore.PROXY, { type: 'system', url: '', bypass: '' });
    let proxyConfig: ProxyConfig;

    if (type === PROXY_TYPE.SYSTEM) {
      proxyConfig = { mode: 'system' };
    } else if (proxy) {
      proxyConfig = { mode: 'fixed_servers', proxyRules: proxy, proxyBypassRules: bypass };
    } else {
      proxyConfig = { mode: 'direct' };
    }

    return proxyConfig;
  }

  public set(key: string, value: unknown) {
    this.store.set(key, value);
  }

  public get<T>(key: string, defaultValue?: T) {
    return this.store.get(key, defaultValue) as T;
  }
}

export const configManager = new ConfigManager();
