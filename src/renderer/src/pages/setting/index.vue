<template>
  <div class="setting view-container" :class="{ 'view-container--mobile': isMobile }">
    <template v-if="isMobile">
      <div class="content" :class="{ 'content--mine': !mobileSection, 'content--section': !!mobileSection }">
        <template v-if="mobileSection">
          <div class="section-head">
            <span class="section-title">{{ $t(`pages.setting.nav.${mobileSection}`) }}</span>
          </div>
          <div class="container">
            <keep-alive>
              <component :is="mobileComponent" :focus="dataFocus" class="content-wrapper"></component>
            </keep-alive>
          </div>
        </template>
        <mobile-view v-else class="content-wrapper" />
      </div>
    </template>

    <template v-else>
      <common-nav :list="componentNav" :active="active" class="sidebar" @change="onNavChange" />

      <div class="content">
        <div class="container">
          <keep-alive>
            <component :is="currentComponent" class="content-wrapper"></component>
          </keep-alive>
        </div>
      </div>
    </template>
  </div>
</template>
<script setup lang="ts">
import { computed, defineAsyncComponent, shallowRef } from 'vue';
import { useRoute } from 'vue-router';

import CommonNav from '@/components/common-nav/index.vue';
import { t } from '@/locales';
import { useSettingStore } from '@/store';
import { isMobile } from '@/utils/platform';

const MobileView = defineAsyncComponent(() => import('./components/mobile/index.vue'));

const componentMap = {
  baseConfig: defineAsyncComponent(() => import('./components/base/index.vue')),
  dataManage: defineAsyncComponent(() => import('./components/data/index.vue')),
  filmSource: defineAsyncComponent(() => import('./components/film/index.vue')),
  liveSource: defineAsyncComponent(() => import('./components/live/index.vue')),
  parseSource: defineAsyncComponent(() => import('./components/parse/index.vue')),
};

type ISectionKey = keyof typeof componentMap;

const route = useRoute();
const storeSetting = useSettingStore();

// Mobile renders the 「我的」 page at /setting and deep-links into the five
// existing sections through ?section=. Desktop ignores the query and keeps
// its two-pane layout untouched.
const mobileSection = computed<ISectionKey | ''>(() => {
  if (!isMobile) return '';

  const section = route.query.section;
  return typeof section === 'string' && Object.hasOwn(componentMap, section) ? (section as ISectionKey) : '';
});

const mobileComponent = computed(() => (mobileSection.value ? componentMap[mobileSection.value] : null));

// Only dataManage declares a focus prop; the others simply ignore it.
const dataFocus = computed<'import' | 'export' | undefined>(() => {
  const focus = route.query.focus;
  return focus === 'import' || focus === 'export' ? focus : undefined;
});

const currentComponent = shallowRef(componentMap[storeSetting.nav.setting || 'baseConfig']);

const active = computed(() => storeSetting.nav.setting || 'baseConfig');
const componentNav = computed(() => [
  { id: 'baseConfig', name: t('pages.setting.nav.baseConfig') },
  { id: 'dataManage', name: t('pages.setting.nav.dataManage') },
  { id: 'filmSource', name: t('pages.setting.nav.filmSource') },
  { id: 'liveSource', name: t('pages.setting.nav.liveSource') },
  { id: 'parseSource', name: t('pages.setting.nav.parseSource') },
]);

const onNavChange = (item: string) => {
  storeSetting.updateConfig({ nav: { ...storeSetting.nav, setting: item } });

  if (Object.hasOwn(componentMap, item)) {
    currentComponent.value = componentMap[item];
  }
};
</script>
<style lang="less" scoped>
.view-container {
  height: 100%;
  width: 100%;
  display: flex;
  flex-direction: row;
  gap: var(--td-size-4);

  .sidebar {
    flex-grow: 0;
    flex-shrink: 0;
  }

  .content {
    height: 100%;
    width: 100%;
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: var(--td-size-4);
    overflow: hidden;
    position: relative;

    .container {
      flex: 1;
      height: 100%;
      width: 100%;

      .content-wrapper {
        width: 100%;
        height: 100%;
        position: relative;
      }
    }
  }

  // ---- mobile: 「我的」 page + route-based sections ----
  &--mobile {
    flex-direction: column;
    gap: 0;

    .content {
      padding: 0 var(--td-comp-paddingLR-l);
      gap: var(--td-size-3);

      &--section {
        .section-head {
          flex: 0 0 auto;
          padding-top: var(--td-comp-paddingTB-s);

          .section-title {
            color: var(--td-text-color-primary);
            font: var(--td-font-title-medium);
            font-weight: 600;
          }
        }

        .container {
          flex: 1;
          height: auto;
          min-height: 0;
        }

        // baseConfig ships its own desktop left inset; the page padding
        // above already provides one on mobile.
        :deep(.view-component-container) {
          padding-left: 0;
        }
      }
    }
  }
}
</style>
