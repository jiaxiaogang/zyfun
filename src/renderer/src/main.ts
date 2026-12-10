/* eslint-disable simple-import-sort/imports */
import { createApp } from 'vue';

import { print as consolePrint } from '@/utils/console';
import { ensureBackendReady, installMobileBridge, isMobile } from '@/utils/platform';
import { dom as initDom } from '@/utils/setup';
import App from './App.vue';
import i18n from './locales';
import router from './router';
import { store } from './store';

import '@/style/index.less';
import 'tdesign-vue-next/es/style/index.css';

const bootstrap = async (): Promise<void> => {
  installMobileBridge();

  if (isMobile) {
    // WebView and Node start in parallel on Android — hold the boot
    // screen until the embedded backend answers health checks.
    await ensureBackendReady();
  }

  initDom();
  consolePrint();

  const app = createApp(App);
  app.use(store);
  app.use(router);
  app.use(i18n);

  app.mount('#app').$nextTick(window.removeLoading);
};

void bootstrap();
