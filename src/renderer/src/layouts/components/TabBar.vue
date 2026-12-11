<template>
  <nav class="tab-bar">
    <div
      v-for="item in items"
      :key="item.path"
      class="tab-item"
      :class="{ 'tab-item--active': item.path === active }"
      @click="router.push(item.path)"
    >
      <span class="tab-icon">
        <component :is="menuIcon(item)"></component>
      </span>
      <span class="tab-label">{{ renderMenuTitle(item.title!) }}</span>
    </div>
  </nav>
</template>
<script setup lang="tsx">
import { computed } from 'vue';
import { useRouter } from 'vue-router';

import RenderIcon from '@/components/render-icon/index.vue';
import { useLocale } from '@/locales/useLocale';
import { allRoutes, getActive } from '@/router';
import type { MenuRoute } from '@/types/interface';

type TabItem = MenuRoute & { icon?: string };

const router = useRouter();
const { locale } = useLocale();

// Same flattening as LayoutSideNav (Base children with full paths, meta
// title/icon hoisted to the item), but the tab bar merges top and bottom
// positions — mobile has a single bar.
const items = computed<TabItem[]>(() => {
  const menuRoutes = allRoutes as Array<MenuRoute>;

  const result: TabItem[] = [];
  menuRoutes
    .filter((item) => item.name === 'Base')
    .forEach((menu) => {
      menu.children.forEach((subMenu) => {
        result.push({
          path: `${menu.path}/${subMenu.path}`.replace(/\/\//, '/'),
          // The mobile tab may read differently from the desktop menu
          // (Film → 片库, Setting → 我的).
          title: subMenu.meta?.mobileTitle ?? subMenu.meta?.title,
          icon: subMenu.meta?.icon,
          meta: subMenu.meta,
        } as TabItem);
      });
    });

  return result
    .sort((a, b) => (a.meta?.orderNo || 0) - (b.meta?.orderNo || 0))
    .filter((item) => item.meta && item.meta.hidden !== true);
});

const active = computed(() => getActive());

const menuIcon = (item: TabItem) => {
  const filled = item.path === active.value;
  if (typeof item.icon === 'string') return <RenderIcon name={`${item.icon}${filled ? '-filled' : ''}`} />;
  return item.icon;
};

const renderMenuTitle = (title: string | Record<string, string>) => {
  if (typeof title === 'string') return title;
  return title[locale.value];
};
</script>
<style lang="less" scoped>
.tab-bar {
  display: flex;
  flex: 0 0 auto;
  // The safe-area padding sits inside a border-box height, so the box must
  // grow by the inset (gesture bar area) instead of squeezing the items.
  height: calc(var(--zy-tab-bar-height, 56px) + env(safe-area-inset-bottom, 0));
  padding-bottom: env(safe-area-inset-bottom, 0);
  background: var(--td-bg-color-secondarycontainer);
  border-top: 1px solid var(--td-component-stroke);

  .tab-item {
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    color: var(--td-text-color-secondary);
    font-size: var(--td-font-size-body-small);
    user-select: none;

    .tab-icon {
      font-size: var(--td-font-size-title-extraLarge);
      line-height: 1;
      display: inline-flex;
    }

    &--active {
      color: var(--td-brand-color);
    }
  }
}
</style>
