import process from 'node:process';

import { loggerService } from '@logger';
import { appLocale } from '@main/services/AppLocale';
import { configManager } from '@main/services/ConfigManager';
import { dbService } from '@main/services/DbService';
import { fastifyService } from '@main/services/FastifyService';
import {
  setup as filmCmsSetup,
  terminate as filmCmsTerminate,
} from '@main/services/FastifyService/routes/v1/film/cms/utils/cache';
import { fileStorage } from '@main/services/FileStorage';
import { pluginService } from '@main/services/PluginService';
import { proxyManager } from '@main/services/ProxyManager';
import { PORT } from '@shared/config/env';
import { LOG_MODULE } from '@shared/config/logger';
import { runFunction } from '@shared/modules/function';

/**
 * Mobile backend entry — the trimmed desktop bootstrap chain
 * (src/main/index.ts) for the embedded nodejs-mobile runtime.
 *
 * Desktop-only concerns (windows, tray, protocol, crash reporter,
 * single instance, devtools) are not part of the mobile bundle. The
 * Capacitor shell injects ZYFUN_FILES_DIR / ZYFUN_LOCALE before the
 * engine starts; the shims read them at module init.
 */
const logger = loggerService.withContext(LOG_MODULE.MAIN);

/**
 * Environment Variable Repair — same TLS posture as the desktop main
 * process (certificate errors ignored for aggregated video sources).
 */
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';

// The embedded runtime runs the production bundle only, so the desktop's
// isDev guard around these handlers is unnecessary here.
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
});

process.on('unhandledRejection', (reason) => {
  logger.error(`Unhandled Rejection: ${reason}`);
});

const terminate = async (): Promise<void> => {
  // Same teardown order as the desktop will-quit handler.
  await filmCmsTerminate();
  await fastifyService.stop();
  await pluginService.clean();
  logger.finish();
};

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    void terminate().then(() => process.exit(0));
  });
}

const main = async (): Promise<void> => {
  await fileStorage.initRequireDir();
  await dbService.init();
  await proxyManager.configureProxy(configManager.proxy);

  const started = await fastifyService.start();
  if (!started) {
    throw new Error('Fastify service failed to start');
  }

  appLocale.init();

  runFunction(() => {
    filmCmsSetup();
    pluginService.autoLaunch();
  });

  logger.info(`Mobile backend ready on port ${PORT}`);
};

main().catch(async (error) => {
  logger.error('Mobile backend startup failed:', error as Error);
  await terminate();
  process.exit(1);
});
