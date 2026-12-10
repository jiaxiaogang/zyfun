/**
 * Mobile stub for src/main/services/CdpElectron.ts.
 *
 * The desktop sniffer drives a hidden Chromium window over CDP
 * (puppeteer-in-electron) — impossible on Android. The WebView-based
 * sniffer bridge lands in M2; until then any call fails loudly instead
 * of crashing the embedded runtime. Type-only surface kept intact so
 * the shared system sniffer utils typecheck unchanged.
 */

export interface ISnifferResult {
  url: string;
  headers?: Record<string, any>;
}

export interface ISnifferOptions {
  runScript?: string;
  initScript?: string;
  customRegex?: string;
  snifferExclude?: string;
  headers?: Record<string, any>;
  timeout?: number;
}

export interface ICdpOptions {
  timeout?: number;
  userAgent?: string;
}

export class CdpElectron {
  constructor(_options: Partial<ICdpOptions> = {}) {}

  public async snifferMedia(_url: string, _options: ISnifferOptions = {}): Promise<ISnifferResult> {
    throw new Error('snifferMedia is not available on mobile — the WebView sniffer bridge lands in M2');
  }
}

export default CdpElectron;
