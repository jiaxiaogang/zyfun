<template>
  <div :class="[`${prefix}-header-container`]">
    <div class="left system-functions">
      <router-control :filter="routerControlFilter" class="system-function no-drag-region" />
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
import { ref } from 'vue';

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
</script>
<style lang="less" scoped></style>
