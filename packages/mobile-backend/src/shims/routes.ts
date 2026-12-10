import { cloud, db } from '@main/services/FastifyService/routes/v1/data/index';
import { manage, tvbox } from '@main/services/FastifyService/routes/v1/file/index';
import { cms, edit, rec, site } from '@main/services/FastifyService/routes/v1/film/index';
import { history, moment, star } from '@main/services/FastifyService/routes/v1/moment/index';
import { analyze, parse } from '@main/services/FastifyService/routes/v1/parse/index';
import pluginApi from '@main/services/FastifyService/routes/v1/plugin/index';
import settingApi from '@main/services/FastifyService/routes/v1/setting/index';
import { binary, ffmpeg, other, process } from '@main/services/FastifyService/routes/v1/system/index';
import type { FastifyPluginAsync } from 'fastify';

/**
 * Mobile shim for src/main/services/FastifyService/routes/index.ts.
 *
 * esbuild has no import.meta.glob, so the desktop's eager glob over the
 * versioned route modules becomes this explicit list. The moment plugins
 * stay despite the moment page being desktop-only: the player and search
 * panel store watch history / favorites through them. aigc, live and v0
 * are desktop-only for now. The system CDP route is dropped too — mobile
 * sniffs via the WebView bridge (M2).
 */
const prefixV1 = (plugin: FastifyPluginAsync) => ({ plugin, prefix: 'api/v1' });

export default [
  prefixV1(cloud),
  prefixV1(db),
  prefixV1(manage),
  prefixV1(tvbox),
  prefixV1(cms),
  prefixV1(edit),
  prefixV1(rec),
  prefixV1(site),
  prefixV1(history),
  prefixV1(moment),
  prefixV1(star),
  prefixV1(analyze),
  prefixV1(parse),
  prefixV1(pluginApi),
  prefixV1(settingApi),
  prefixV1(binary),
  prefixV1(ffmpeg),
  prefixV1(other),
  prefixV1(process),
];
