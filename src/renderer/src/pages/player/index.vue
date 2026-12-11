<template>
  <div class="layout-player" :class="{ 'layout-player--mobile-film': isFilmMobile }">
    <t-layout :class="[`${prefix}-layout`]">
      <t-header class="drag-region" :class="[`${prefix}-header`, active.headerPin ? 'pin' : '']">
        <l-header :title="title" :browse="headerFormData.browse" @browse="handleBrowse" @anthology="onAnthology" />
      </t-header>
      <t-layout :class="[`${prefix}-main`]">
        <t-content :class="[`${prefix}-content`]">
          <div :class="[`${prefix}-content-container`, { 'content-container--mobile-film': isFilmMobile }]">
            <div class="player-stage">
              <multi-player ref="playerRef" class="media-player" @update-time="onTimeUpdate" />
            </div>
            <div class="dock-show" @click="toggleAside">
              <chevron-left-icon v-if="active.aside" class="dock-icon" />
              <chevron-right-icon v-else class="dock-icon" />
            </div>
            <!-- Mobile film: the aside lives in the page flow below the
                 player instead of a drawer, so episodes/actions stay visible
                 while the video keeps playing. -->
            <div v-if="isFilmMobile" ref="mobileFilmDetail" class="mobile-film-detail">
              <div :class="[`${prefix}-aside-container`]">
                <component
                  :is="currentAsideComponent"
                  class="container-aside"
                  :store="playerStoreFormData"
                  :process="processFormData"
                  @barrage="updateBarrage"
                  @create="handlePlayerCreate"
                  @pause="handlePlayerPause"
                  @seek="handlePlayerSeek"
                  @update="updateConf"
                />
              </div>
            </div>
          </div>
        </t-content>
        <t-aside v-if="!isMobile" v-show="!active.aside" :class="[`${prefix}-aside`]">
          <div :class="[`${prefix}-aside-container`]">
            <component
              :is="currentAsideComponent"
              class="container-aside"
              :store="playerStoreFormData"
              :process="processFormData"
              @barrage="updateBarrage"
              @create="handlePlayerCreate"
              @pause="handlePlayerPause"
              @seek="handlePlayerSeek"
              @update="updateConf"
            />
          </div>
        </t-aside>
      </t-layout>
    </t-layout>

    <!-- Mobile live/parse: the desktop aside is width-hidden below 640px —
         the same component lives in a right-side drawer instead, opened from
         the header anthology button. Film type renders it in the page flow
         instead (see .mobile-film-detail above). -->
    <t-drawer
      v-if="isMobile && !isFilmMobile"
      v-model:visible="active.anthology"
      placement="right"
      size="85%"
      :title="$t('pages.player.film.anthology')"
      :footer="null"
      class="anthology-drawer"
    >
      <component
        :is="currentAsideComponent"
        class="container-aside"
        :store="playerStoreFormData"
        :process="processFormData"
        @barrage="updateBarrage"
        @create="handleAnthologyCreate"
        @pause="handlePlayerPause"
        @seek="handlePlayerSeek"
        @update="updateConf"
      />
    </t-drawer>
  </div>
</template>
<script setup lang="ts">
import { APP_NAME } from '@shared/config/appInfo';
import { SYSTEM_M3U8_AD_REMOVE_API } from '@shared/config/env';
import { IPC_CHANNEL } from '@shared/config/ipcChannel';
import { WINDOW_NAME } from '@shared/config/window';
import { isArray, isArrayEmpty } from '@shared/modules/validate';
import type { IBarrageResult } from '@shared/types/barrage';
import { merge } from 'es-toolkit';
import { ChevronLeftIcon, ChevronRightIcon } from 'tdesign-icons-vue-next';
import { computed, defineAsyncComponent, onMounted, onUnmounted, ref, shallowRef, useTemplateRef, watch } from 'vue';

import type { IMultiPlayerOptions, MultiPlayerInstance } from '@/components/multi-player';
import { MultiPlayer } from '@/components/multi-player';
import { prefix } from '@/config/global';
import type { IStorePlayer } from '@/config/player';
import { t } from '@/locales';
import { usePlayerStore } from '@/store';
import type { IVideoProcess } from '@/types/player';
import { isMobile } from '@/utils/platform';
import { lockOrientation, setSystemBarsHidden, unlockOrientation } from '@/utils/screenOrientation';

import LHeader from './components/Header.vue';

const storePlayer = usePlayerStore();

const componentMap = {
  film: defineAsyncComponent(() => import('./components/AsideFilm.vue')),
  live: defineAsyncComponent(() => import('./components/AsideLive.vue')),
  parse: defineAsyncComponent(() => import('./components/AsideParse.vue')),
};

const playerRef = useTemplateRef<MultiPlayerInstance | null>('playerRef');
const mobileFilmDetail = useTemplateRef<HTMLElement | null>('mobileFilmDetail');
const currentAsideComponent = shallowRef(componentMap[storePlayer.type]);

// Film on mobile renders the aside in the page flow below the video; live
// and parse keep the drawer.
const isFilmMobile = computed(() => isMobile && storePlayer.type === 'film');

const playerFormData = ref<IMultiPlayerOptions>({
  url: '',
  autoplay: true,
  next: false,
  quality: [],
  isLive: false,
  headers: {},
  type: 'auto',
  startTime: 0,
  container: 'play-mse',
});
const processFormData = ref<IVideoProcess>({
  currentTime: 0,
  duration: 0,
});
const headerFormData = ref({
  browse: false,
});
const playerStoreFormData = computed<IStorePlayer>(() => storePlayer.$state);

const active = ref({
  aside: false,
  headerPin: false,
  anthology: false,
});

const title = computed(() => {
  const type = storePlayer.type;
  const info = storePlayer.data.info;

  return (type === 'film' ? info.vod_name : info.name) || APP_NAME;
});

watch(
  () => storePlayer.setting.skipAd,
  (val) => {
    const watchTime = processFormData.value.currentTime;
    handlePlayerCreate({ ...playerFormData.value, skipAd: val, startTime: watchTime }, 'new');
  },
);

onMounted(() => setup());
onUnmounted(() => dispose());

const setup = () => {
  window.electron.ipcRenderer.on(IPC_CHANNEL.WINDOW_DESTROY, () => {
    storePlayer.updateConfig({ status: false });
    window.electron.ipcRenderer.send(IPC_CHANNEL.WINDOW_DESTROY_RELAY);
  });

  window.electron.ipcRenderer.on(IPC_CHANNEL.MEDIA_PAUSE, (_event, status) => {
    status === true ? playerRef.value?.pause() : playerRef.value?.play();
  });

  window.electron.ipcRenderer.on(IPC_CHANNEL.MEDIA_BROWSE, (_event, status) => {
    if (headerFormData.value.browse) {
      if (status) {
        window.electron.ipcRenderer.invoke(IPC_CHANNEL.WINDOW_HIDE, WINDOW_NAME.PLAYER);
        playerRef.value?.pause();
      } else {
        window.electron.ipcRenderer.invoke(IPC_CHANNEL.WINDOW_SHOW, WINDOW_NAME.PLAYER);
        playerRef.value?.play();
      }
    }
  });

  document.title = `${APP_NAME}(${t('pages.player.title')})`;
};

const dispose = () => {
  // Leaving the player hands orientation and the system bars back.
  unlockOrientation();
  setSystemBarsHidden(false);
  storePlayer.updateConfig({ status: false });
};

const toggleAside = () => {
  active.value.aside = !active.value.aside;
};

const onAnthology = () => {
  if (isFilmMobile.value) {
    mobileFilmDetail.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  active.value.anthology = true;
};

const handleAnthologyCreate = (item: IMultiPlayerOptions & { skipAd?: boolean }) => {
  handlePlayerCreate(item);
  // Picked an episode from the drawer — dismiss it so the video shows.
  active.value.anthology = false;
};

// Real-device feedback: entering fullscreen on a wide video should rotate
// to landscape; vertical videos keep the current orientation. Re-bound on
// every create because a new adapter brings a new player instance.
let fullscreenOrientation: { art: any; handler: (state: boolean) => void } | null = null;

const bindFullscreenOrientation = () => {
  const art = playerRef.value?.instance?.() as any;
  if (!art || fullscreenOrientation?.art === art) return;

  const handler = (state: boolean) => {
    const video = art.video as HTMLVideoElement | undefined;
    if (state && video && video.videoWidth > video.videoHeight) {
      lockOrientation('landscape');
    } else {
      unlockOrientation();
    }
    // The WebView fullscreen leaves the system bars in place — drop them
    // for the real fullscreen picture, restore on exit.
    setSystemBarsHidden(state);
  };

  art.on('fullscreen', handler);
  fullscreenOrientation = { art, handler };
};

const handleBrowse = (val: boolean) => {
  headerFormData.value.browse = val;
};

const handleUrlAdRemove = (url: string, remove: boolean = false): string => {
  if (!url.startsWith('http')) return url;

  if (remove && !url.startsWith(SYSTEM_M3U8_AD_REMOVE_API)) {
    return `${SYSTEM_M3U8_AD_REMOVE_API}?url=${encodeURIComponent(url)}`;
  }
  if (!remove && url.startsWith(SYSTEM_M3U8_AD_REMOVE_API)) {
    return decodeURIComponent(url.replace(`${SYSTEM_M3U8_AD_REMOVE_API}?url=`, ''));
  }

  return url;
};

const onTimeUpdate = (time: IVideoProcess) => (processFormData.value = time);

const updateConf = (item: IStorePlayer) => storePlayer.updateConfig(item);

const updateBarrage = (item: IBarrageResult) => {
  setTimeout(() => {
    playerRef.value?.barrage(item.list, item.id);
  }, 0);
};

const handlePlayerCreate = async (
  item: IMultiPlayerOptions & { skipAd?: boolean },
  mode: 'switch' | 'new' = 'switch',
) => {
  const player = storePlayer.player;

  if (player.type === 'custom') {
    window.electron.ipcRenderer.invoke(IPC_CHANNEL.CALL_PLAYER, player.external, item.url);
  } else {
    const finalItem: IMultiPlayerOptions = {
      ...item,
      url: handleUrlAdRemove(item.url, item.skipAd),
      quality:
        isArray(item.quality) && !isArrayEmpty(item.quality)
          ? item.quality.map((q) => ({ name: q.name, url: handleUrlAdRemove(q.url, item.skipAd) }))
          : [],
    };
    playerFormData.value = merge(playerFormData.value, finalItem);
    await playerRef.value?.create(playerFormData.value, player.type, mode);
    bindFullscreenOrientation();
  }
};

const handlePlayerPause = () => playerRef.value?.pause();

const handlePlayerSeek = (time: number) => playerRef.value?.seek(time);
</script>
<style lang="less" scoped>
@import '@/style/player.less';
</style>
