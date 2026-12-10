import { loggerService } from '@logger';
import { LOG_MODULE } from '@shared/config/logger';

/**
 * Mobile shim for src/main/services/ProxyManager/index.ts.
 *
 * Proxying is a no-op on Android: there are no electron sessions to
 * configure, and Android apps don't inherit a system HTTP proxy for
 * outbound sockets. The system-proxy setting UI still works (it just
 * has no runtime effect) until a mobile-specific proxy story lands.
 */
const logger = loggerService.withContext(LOG_MODULE.APP_PROXY);

export class ProxyManager {
  async configureProxy(config: { mode?: string; proxyRules?: string; proxyBypassRules?: string }): Promise<void> {
    logger.info(`configureProxy (mobile no-op): ${config?.mode} ${config?.proxyRules}`);
  }
}

export const proxyManager = new ProxyManager();
