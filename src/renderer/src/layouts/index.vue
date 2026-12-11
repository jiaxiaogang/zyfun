<template>
  <div class="layout" :class="{ 'layout--mobile': isMobile }">
    <t-layout :class="[`${prefix}-layout`, `${prefix}-layout-component`]">
      <t-aside v-if="!isMobile" :class="[`${prefix}-aside`, `${prefix}-layout-component`]">
        <layout-side-nav />
      </t-aside>
      <t-layout :class="[`${prefix}-main`, `${prefix}-layout-component`]">
        <t-header class="drag-region" :class="[`${prefix}-header`, `${prefix}-layout-component`]">
          <layout-header />
        </t-header>
        <t-content :class="[`${prefix}-content`, `${prefix}-layout-component`]">
          <layout-content />
        </t-content>
        <!-- Mobile nav: bottom tab bar instead of the desktop side rail. -->
        <tab-bar v-if="isMobile" />
      </t-layout>
    </t-layout>
  </div>
</template>
<script setup lang="ts">
import { prefix } from '@/config/global';
import { isMobile } from '@/utils/platform';

import LayoutContent from './components/LayoutContent.vue';
import LayoutHeader from './components/LayoutHeader.vue';
import LayoutSideNav from './components/LayoutSideNav.vue';
import TabBar from './components/TabBar.vue';

// Named so App.vue's root keep-alive can cache this layout across
// top-level round-trips (the mobile in-app player route).
defineOptions({
  name: 'BaseLayout',
});
</script>
<style lang="less" scoped>
@import '@/style/layout.less';

// The shared content style computes its height from the header only; on
// mobile the bottom tab bar joins the same flex column and needs the room.
// The main column also keeps its desktop width minus the (removed) aside.
.layout--mobile {
  --zy-tab-bar-height: 56px;

  :deep(.@{starter-prefix}-main) {
    width: 100%;
  }

  :deep(.@{starter-prefix}-content) {
    height: calc(
      100% - var(--td-layout-size-header) - var(--zy-tab-bar-height) - env(safe-area-inset-top, 0) -
        env(safe-area-inset-bottom, 0)
    );
  }
}
</style>
