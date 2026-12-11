<template>
  <div :class="[`${prefix}-header-container`]">
    <div class="left system-functions">
      <!-- Mobile keeps a single back affordance; forward/refresh stay desktop-only.
           The wrapper carries .system-function so layout.less styles the button
           like the other header items. -->
      <div v-if="isMobile && canGoBack" class="system-function no-drag-region">
        <t-button theme="default" shape="square" @click="router.back()">
          <template #icon><chevron-left-icon /></template>
        </t-button>
      </div>
      <router-control v-if="!isMobile" :filter="routerControlFilter" class="system-function no-drag-region" />
      <search-panel class="system-function no-drag-region" />
      <player-show class="system-function no-drag-region" />
    </div>
    <div class="right system-functions">
      <!-- Window controls and the quick menu are desktop-only affordances;
           on Android the tab bar hosts navigation instead. -->
      <quick-menu v-if="!isMobile" :filter="quickMenuFilter" class="system-functions no-drag-region" />
      <system-control v-if="!isMobile" :filter="systemControlFilter" class="system-function no-drag-region" />
    </div>
  </div>
</template>
<script setup lang="ts">
import { ChevronLeftIcon } from 'tdesign-icons-vue-next';
import { ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';

import PlayerShow from '@/components/play-show/index.vue';
import QuickMenu from '@/components/quick-menu/index.vue';
import RouterControl from '@/components/router-control/index.vue';
import SearchPanel from '@/components/search-panel/index.vue';
import SystemControl from '@/components/system-control/index.vue';
import { prefix } from '@/config/global';
import { isMobile } from '@/utils/platform';

const routerControlFilter = ref([]);
const quickMenuFilter = ref(['language', 'skin', 'setting', 'lab']);
const systemControlFilter = ref([]);

const route = useRoute();
const router = useRouter();

// vue-router records a numeric position in history.state (same source the
// native back handler uses); position 0 is the first entry.
const canGoBack = ref(false);
const syncCanGoBack = () => {
  const position = window.history.state?.position;
  canGoBack.value = typeof position === 'number' && position > 0;
};
watch(() => route.fullPath, syncCanGoBack, { immediate: true, flush: 'post' });
</script>
<style lang="less" scoped></style>
