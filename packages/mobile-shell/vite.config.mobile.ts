import path, { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { TDesignResolver } from '@tdesign-vue-next/auto-import-resolver';
import vue from '@vitejs/plugin-vue';
import vueJsx from '@vitejs/plugin-vue-jsx';
import AutoImport from 'unplugin-auto-import/vite';
import Components from 'unplugin-vue-components/vite';
import { defineConfig } from 'vite';
import viteSvgLoader from 'vite-svg-loader';

/**
 * Renderer build for the Android WebView shell.
 *
 * Mirrors the desktop `electron.vite.config.ts` renderer section, with
 * three differences: it runs with `--mode mobile` (loads this package's
 * `.env.mobile` — VITE_MOBILE=1 + loopback API base), it outputs
 * straight into this package's `www/` for Capacitor to sync, and it has
 * no electron-vite specifics. Desktop builds are untouched.
 */

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '../..');

export default defineConfig({
  root: resolve(ROOT, 'src/renderer'),
  base: './',
  envDir: HERE,
  plugins: [
    vue({
      template: {
        compilerOptions: {
          isCustomElement: (tag) => ['webview'].includes(tag),
        },
      },
    }),
    vueJsx(),
    AutoImport({
      resolvers: [
        TDesignResolver({
          library: 'vue-next',
        }),
        TDesignResolver({
          library: 'chat',
        }),
      ],
    }),
    Components({
      resolvers: [
        TDesignResolver({
          library: 'vue-next',
        }),
        TDesignResolver({
          library: 'chat',
        }),
      ],
    }),
    viteSvgLoader(),
  ],
  resolve: {
    alias: {
      '@': resolve(ROOT, 'src/renderer/src'),
      '@pkg': resolve(ROOT, 'package.json'),
      '@renderer': resolve(ROOT, 'src/renderer'),
      '@shared': resolve(ROOT, 'src/shared'),
      '@logger': resolve(ROOT, 'src/main/services/LoggerService'),
    },
  },
  worker: {
    format: 'es',
  },
  css: {
    preprocessorOptions: {
      less: {
        modifyVars: {
          hack: `true; @import (reference) "${resolve(ROOT, 'src/renderer/src/style/variables.less')}";`,
        },
        math: 'strict',
        javascriptEnabled: true,
      },
    },
  },
  build: {
    target: 'esnext',
    outDir: resolve(HERE, 'www'),
    emptyOutDir: true,
    rollupOptions: {
      external: ['crypto'],
      input: {
        index: resolve(ROOT, 'src/renderer/index.html'),
      },
      output: {
        entryFileNames: `assets/entry/[name]_[hash].js`,
        chunkFileNames: `assets/chunk/[name]_[hash].js`,
        assetFileNames: `assets/static/[ext]/[name]_[hash].[ext]`,
      },
    },
  },
});
