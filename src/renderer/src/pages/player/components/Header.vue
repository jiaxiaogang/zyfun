<template>
  <div :class="[`${prefix}-header-container`]">
    <div class="left system-functions">
      <div class="back-main system-function no-drag-region">
        <t-button theme="default" variant="text" class="btn" @click="handleBackMain">
          <template #icon><home-icon /></template>
          {{ $t('pages.player.header.backMain') }}
        </t-button>
      </div>
    </div>
    <div class="spacer system-functions">
      <span class="txthide txthide1">{{ titleFormData }}</span>
    </div>
    <div class="right system-functions">
      <!-- Mobile: the episode aside is width-hidden below 640px, so the
           anthology button opens it as a drawer instead. -->
      <div v-if="isMobile" class="system-function no-drag-region">
        <t-button theme="default" shape="square" class="anthology-button" @click="emit('anthology')">
          <template #icon><view-module-icon /></template>
        </t-button>
      </div>
      <div class="system-function no-drag-region">
        <t-button theme="default" shape="square" class="browse-button" @click="handleBrowse">
          <template #icon>
            <browse-icon v-if="browseFormData" />
            <browse-off-icon v-else />
          </template>
        </t-button>
      </div>
      <system-control class="system-function no-drag-region" />
    </div>
  </div>
</template>
<script setup lang="ts">
import { APP_NAME } from '@shared/config/appInfo';
import { IPC_CHANNEL } from '@shared/config/ipcChannel';
import { BrowseIcon, BrowseOffIcon, HomeIcon, ViewModuleIcon } from 'tdesign-icons-vue-next';
import { onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';

import logoIcon from '@/assets/icon.png';
import SystemControl from '@/components/system-control/index.vue';
import { prefix } from '@/config/global';
import { isMobile } from '@/utils/platform';

const props = defineProps({
  title: {
    type: String,
    default: '',
  },
  browse: {
    type: Boolean,
    default: false,
  },
});

const emit = defineEmits(['browse', 'anthology']);

const router = useRouter();

const titleFormData = ref(props.title);
const browseFormData = ref(props.browse);

watch(
  () => props.title,
  (val) => (titleFormData.value = val),
);
watch(
  () => props.browse,
  (val) => (browseFormData.value = val),
);
watch(
  () => titleFormData.value,
  () => setSystemMediaMetadata(),
);

onMounted(() => setup());

const setup = () => {
  setSystemMediaMetadata();
};

const handleBackMain = () => {
  if (isMobile) {
    // No separate main window on Android — go back to the previous page
    // (state is preserved by the root keep-alive); fall back to the film
    // route when there is no in-app history left.
    if (window.history.length <= 1) {
      router.push({ path: '/film' });
      return;
    }
    router.back();
    return;
  }
  window.electron.ipcRenderer.invoke(IPC_CHANNEL.WINDOW_MAIN);
};

const handleBrowse = () => {
  browseFormData.value = !browseFormData.value;
  emit('browse', browseFormData.value);
};

const setSystemMediaMetadata = () => {
  if ('mediaSession' in navigator) {
    const doc = {
      title: titleFormData.value,
      artist: APP_NAME,
      artwork: [{ src: logoIcon, sizes: '128x128', type: 'image/png' }],
    };

    navigator.mediaSession.metadata = new MediaMetadata(doc);
  }
};
</script>
<style lang="less" scoped>
.back-main {
  width: auto;
}
</style>
