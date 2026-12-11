<template>
  <div class="mine">
    <!-- 身份头部 -->
    <div class="identity">
      <div class="avatar">{{ APP_INITIAL }}</div>
      <div class="identity-meta">
        <div class="identity-name">{{ APP_NAME }}</div>
        <div class="identity-sub">{{ $t('pages.setting.mobile.siteCount', [stats.site]) }}</div>
      </div>
    </div>

    <!-- 数据看板 -->
    <div class="stats">
      <div class="stat">
        <div class="stat-value">{{ stats.history }}</div>
        <div class="stat-label">{{ $t('pages.setting.mobile.stat.history') }}</div>
      </div>
      <div class="stat">
        <div class="stat-value">{{ stats.star }}</div>
        <div class="stat-label">{{ $t('pages.setting.mobile.stat.star') }}</div>
      </div>
      <div class="stat">
        <div class="stat-value">{{ stats.site }}</div>
        <div class="stat-label">{{ $t('pages.setting.mobile.stat.site') }}</div>
      </div>
    </div>

    <!-- 功能宫格 -->
    <div class="tiles">
      <div v-for="tile in tiles" :key="tile.key" class="tile" @click="tile.action()">
        <span class="tile-icon" :class="`tile-icon--${tile.tone}`">
          <component :is="tile.icon" size="22px" />
        </span>
        <span class="tile-label">{{ tile.label }}</span>
      </div>
    </div>

    <!-- 通用设置 -->
    <div class="group">
      <div class="group-title">{{ $t('pages.setting.mobile.general') }}</div>
      <div class="group-body">
        <div class="row" @click="activeSheet = 'theme'">
          <span class="row-label">{{ $t('common.theme.title') }}</span>
          <span class="row-value">{{ themeValueLabel }}</span>
          <chevron-right-icon class="row-arrow" />
        </div>
        <div class="row" @click="activeSheet = 'lang'">
          <span class="row-label">{{ $t('common.lang') }}</span>
          <span class="row-value">{{ langValueLabel }}</span>
          <chevron-right-icon class="row-arrow" />
        </div>
        <div class="row" @click="activeSheet = 'scope'">
          <span class="row-label">{{ $t('pages.setting.mobile.searchScope') }}</span>
          <span class="row-value">{{ scopeValueLabel }}</span>
          <chevron-right-icon class="row-arrow" />
        </div>
        <div class="row" @click="navigate('baseConfig')">
          <span class="row-label">{{ $t('pages.setting.mobile.more') }}</span>
          <chevron-right-icon class="row-arrow" />
        </div>
      </div>
    </div>

    <div class="footer">{{ APP_NAME }} v{{ APP_VERSION }}</div>

    <!-- 底部弹层 -->
    <teleport to="body">
      <div v-if="activeSheet" class="sheet-mask" @click.self="activeSheet = ''">
        <div class="sheet">
          <div class="sheet-head">
            <span class="sheet-title">{{ sheetTitle }}</span>
            <close-icon class="sheet-close" @click="activeSheet = ''" />
          </div>
          <div class="sheet-body">
            <template v-if="activeSheet === 'theme'">
              <div v-for="item in themeOptions" :key="item.value" class="sheet-option" @click="changeTheme(item.value)">
                <span class="option-label">{{ item.label }}</span>
                <check-icon v-if="storeSetting.displayTheme === item.value" class="option-check" />
              </div>
            </template>
            <template v-else-if="activeSheet === 'lang'">
              <div v-for="item in langOptions" :key="item.value" class="sheet-option" @click="changeLang(item.value)">
                <span class="option-label">{{ item.label }}</span>
                <check-icon v-if="storeSetting.lang === item.value" class="option-check" />
              </div>
            </template>
            <template v-else-if="activeSheet === 'scope'">
              <div v-for="item in scopeOptions" :key="item.value" class="sheet-option" @click="changeScope(item.value)">
                <span class="option-label">{{ item.label }}</span>
                <check-icon v-if="siteConf.searchMode === item.value" class="option-check" />
              </div>
            </template>
            <template v-else-if="activeSheet === 'about'">
              <div class="about">
                <div class="about-name">{{ APP_NAME }}</div>
                <div class="about-version">v{{ APP_VERSION }}</div>
              </div>
              <div class="sheet-option" @click="openDisclaimer">
                <span class="option-label">{{ $t('pages.setting.mobile.about.disclaimer') }}</span>
                <chevron-right-icon class="row-arrow" />
              </div>
            </template>
          </div>
        </div>
      </div>
    </teleport>

    <disclaimer-view v-model:visible="disclaimerVisible" />
  </div>
</template>
<script setup lang="ts">
import { APP_NAME, APP_VERSION } from '@shared/config/appInfo';
import type { IThemeWithoutSystem } from '@shared/config/theme';
import { THEME } from '@shared/config/theme';
import type { ILang } from '@shared/locales';
import {
  CheckIcon,
  ChevronRightIcon,
  ClearIcon,
  CloseIcon,
  DownloadIcon,
  InfoCircleIcon,
  PaletteIcon,
  PlayCircleIcon,
  ServerIcon,
  TvIcon,
  UploadIcon,
} from 'tdesign-icons-vue-next';
import { DialogPlugin, MessagePlugin } from 'tdesign-vue-next';
import type { Component } from 'vue';
import { computed, onActivated, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import { dataDbClear } from '@/api/data';
import { fetchSiteActive } from '@/api/film';
import { fetchHistoryPage, fetchStarPage } from '@/api/moment';
import { getSettingDetail, putSetting } from '@/api/setting';
import { emitterChannel, emitterSource } from '@/config/emitterChannel';
import { langList, t } from '@/locales';
import DisclaimerView from '@/pages/Disclaimer.vue';
import { useSettingStore } from '@/store';
import emitter from '@/utils/emitter';

const router = useRouter();
const storeSetting = useSettingStore();

const APP_INITIAL = APP_NAME.slice(0, 1).toUpperCase();

// ---------------------------------------------------------------------------
// stats

const stats = ref({ history: 0, star: 0, site: 0 });
const siteConf = ref({ searchMode: 'all', filterMode: false });
let refreshing = false;

// onMounted and onActivated both fire on first mount; the guard keeps that to
// one round of requests while still refreshing on every return to this page.
const refresh = async () => {
  if (refreshing) return;
  refreshing = true;

  const [history, star, site, conf] = await Promise.allSettled([
    fetchHistoryPage({ pageNum: 1, pageSize: 1, type: [1] }),
    fetchStarPage({ pageNum: 1, pageSize: 1 }),
    fetchSiteActive(),
    getSettingDetail('site'),
  ]);

  if (history.status === 'fulfilled') stats.value.history = history.value?.total ?? 0;
  if (star.status === 'fulfilled') stats.value.star = star.value?.total ?? 0;
  if (site.status === 'fulfilled') stats.value.site = site.value?.list?.length ?? 0;
  if (conf.status === 'fulfilled' && conf.value) siteConf.value = { ...siteConf.value, ...conf.value };

  refreshing = false;
};

onMounted(refresh);
onActivated(refresh);

// ---------------------------------------------------------------------------
// tiles & navigation

const navigate = (section: string, focus?: 'import' | 'export') => {
  router.push({ path: '/setting', query: { section, ...(focus ? { focus } : {}) } });
};

interface ITile {
  key: string;
  label: string;
  icon: Component;
  tone: 'brand' | 'success' | 'warning' | 'danger' | 'neutral';
  action: () => void;
}

const tiles = computed<ITile[]>(() => [
  {
    key: 'import',
    label: t('pages.setting.mobile.tile.import'),
    icon: DownloadIcon,
    tone: 'brand',
    action: () => navigate('dataManage', 'import'),
  },
  {
    key: 'export',
    label: t('pages.setting.mobile.tile.export'),
    icon: UploadIcon,
    tone: 'success',
    action: () => navigate('dataManage', 'export'),
  },
  {
    key: 'siteManage',
    label: t('pages.setting.mobile.tile.siteManage'),
    icon: ServerIcon,
    tone: 'warning',
    action: () => navigate('filmSource'),
  },
  {
    key: 'liveSource',
    label: t('pages.setting.mobile.tile.liveSource'),
    icon: TvIcon,
    tone: 'danger',
    action: () => navigate('liveSource'),
  },
  {
    key: 'parseSource',
    label: t('pages.setting.mobile.tile.parseSource'),
    icon: PlayCircleIcon,
    tone: 'brand',
    action: () => navigate('parseSource'),
  },
  {
    key: 'theme',
    label: t('pages.setting.mobile.tile.theme'),
    icon: PaletteIcon,
    tone: 'success',
    action: () => (activeSheet.value = 'theme'),
  },
  {
    key: 'clearCache',
    label: t('pages.setting.mobile.tile.clearCache'),
    icon: ClearIcon,
    tone: 'warning',
    action: handleClearCache,
  },
  {
    key: 'about',
    label: t('pages.setting.mobile.tile.about'),
    icon: InfoCircleIcon,
    tone: 'neutral',
    action: () => (activeSheet.value = 'about'),
  },
]);

// ---------------------------------------------------------------------------
// sheets

type ISheetType = '' | 'theme' | 'lang' | 'scope' | 'about';

const activeSheet = ref<ISheetType>('');
const disclaimerVisible = ref(false);

const sheetTitle = computed(() => {
  const map: Record<ISheetType, string> = {
    '': '',
    theme: t('common.theme.title'),
    lang: t('common.lang'),
    scope: t('pages.setting.mobile.searchScope'),
    about: t('pages.setting.mobile.about.title'),
  };
  return map[activeSheet.value];
});

const themeOptions: Array<{ value: IThemeWithoutSystem; label: string }> = [
  { value: THEME.DARK, label: t('common.theme.dark') },
  { value: THEME.LIGHT, label: t('common.theme.light') },
];

const langOptions = computed<Array<{ value: ILang; label: string }>>(() => [
  { value: 'system', label: t('common.followSystem') },
  ...langList.value.map((lang) => ({ value: lang.value, label: lang.label })),
]);

const scopeOptions = computed<Array<{ value: string; label: string }>>(() => [
  { value: 'site', label: t('pages.setting.base.site.search.local') },
  { value: 'group', label: t('pages.setting.base.site.search.group') },
  { value: 'all', label: t('pages.setting.base.site.search.all') },
]);

const themeValueLabel = computed(() => t(`common.theme.${storeSetting.displayTheme}`));
const langValueLabel = computed(
  () => langOptions.value.find((item) => item.value === storeSetting.lang)?.label ?? storeSetting.lang,
);
const scopeValueLabel = computed(
  () => scopeOptions.value.find((item) => item.value === siteConf.value.searchMode)?.label ?? siteConf.value.searchMode,
);

// The store drives the live theme; the backend write keeps fetchSetup from
// reverting the choice on the next launch.
const changeTheme = async (value: IThemeWithoutSystem) => {
  activeSheet.value = '';
  if (storeSetting.theme === value) return;

  storeSetting.updateConfig({ theme: value });
  try {
    await putSetting({ key: 'theme', value });
  } catch (error) {
    console.error('Failed to save theme:', error);
    MessagePlugin.error(t('pages.setting.mobile.saveFailed'));
  }
};

const changeLang = async (value: ILang) => {
  activeSheet.value = '';
  if (storeSetting.lang === value) return;

  storeSetting.updateConfig({ lang: value });
  try {
    await putSetting({ key: 'lang', value });
  } catch (error) {
    console.error('Failed to save lang:', error);
    MessagePlugin.error(t('pages.setting.mobile.saveFailed'));
  }
};

const changeScope = async (value: string) => {
  activeSheet.value = '';
  if (siteConf.value.searchMode === value) return;

  const next = { ...siteConf.value, searchMode: value };
  try {
    await putSetting({ key: 'site', value: next });
    siteConf.value = next;
    emitter.emit(emitterChannel.REFRESH_SEARCH_CONFIG, { source: emitterSource.SETTING_BASE });
  } catch (error) {
    console.error('Failed to save search scope:', error);
    MessagePlugin.error(t('pages.setting.mobile.saveFailed'));
  }
};

const handleClearCache = () => {
  const dialog = DialogPlugin({
    header: t('pages.setting.mobile.clearCacheTitle'),
    body: t('pages.setting.mobile.clearCacheConfirm'),
    width: 'calc(100vw - 32px)',
    placement: 'center',
    confirmBtn: t('common.confirm'),
    cancelBtn: t('common.cancel'),
    onConfirm: async () => {
      try {
        const resp = await dataDbClear({ type: ['cache'] });
        if (resp?.success) MessagePlugin.success(t('pages.setting.mobile.clearCacheSuccess'));
        else MessagePlugin.warning(t('common.fail'));
      } catch (error) {
        console.error('Failed to clear cache:', error);
        MessagePlugin.error(`${t('common.error')}: ${(error as Error).message}`);
      }
      dialog.hide();
    },
    onClose: () => dialog.hide(),
  });
};

const openDisclaimer = () => {
  activeSheet.value = '';
  disclaimerVisible.value = true;
};
</script>
<style lang="less" scoped>
.mine {
  height: 100%;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: var(--td-size-4);
  padding-bottom: var(--td-comp-paddingTB-l);
}

.identity {
  display: flex;
  align-items: center;
  gap: var(--td-size-4);
  padding: var(--td-comp-paddingTB-l) 0 var(--td-comp-paddingTB-s);

  .avatar {
    display: flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 auto;
    width: 64px;
    height: 64px;
    border-radius: 50%;
    background: linear-gradient(135deg, #ff7a45, #f5222d);
    color: #fff;
    font-size: 28px;
    font-weight: 700;
  }

  .identity-name {
    font: var(--td-font-title-medium);
    font-weight: 600;
    color: var(--td-text-color-primary);
  }

  .identity-sub {
    margin-top: var(--td-comp-margin-xs);
    color: var(--td-text-color-placeholder);
    font: var(--td-font-body-small);
  }
}

.stats {
  display: flex;
  padding: var(--td-comp-paddingTB-m) 0;
  border-radius: var(--td-radius-large);
  background: var(--td-bg-color-container);

  .stat {
    position: relative;
    flex: 1;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--td-comp-margin-xs);

    & + .stat::before {
      content: '';
      position: absolute;
      left: 0;
      top: 50%;
      transform: translateY(-50%);
      width: 1px;
      height: 24px;
      background: var(--td-component-stroke);
    }

    .stat-value {
      color: var(--td-text-color-primary);
      font-size: 20px;
      font-weight: 700;
      line-height: 1;
    }

    .stat-label {
      color: var(--td-text-color-placeholder);
      font: var(--td-font-body-small);
    }
  }
}

.tiles {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  row-gap: var(--td-comp-paddingTB-l);
  padding: var(--td-comp-paddingTB-l) var(--td-comp-paddingLR-s);
  border-radius: var(--td-radius-large);
  background: var(--td-bg-color-container);

  .tile {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--td-comp-margin-s);
    cursor: pointer;

    &:active {
      opacity: 0.7;
    }

    .tile-icon {
      display: flex;
      align-items: center;
      justify-content: center;
      width: 40px;
      height: 40px;
      border-radius: var(--td-radius-medium);

      &--brand {
        background: var(--td-brand-color-1);
        color: var(--td-brand-color);
      }

      &--success {
        background: var(--td-success-color-1);
        color: var(--td-success-color);
      }

      &--warning {
        background: var(--td-warning-color-1);
        color: var(--td-warning-color);
      }

      &--danger {
        background: var(--td-error-color-1);
        color: var(--td-error-color);
      }

      &--neutral {
        background: var(--td-bg-color-secondarycontainer);
        color: var(--td-text-color-secondary);
      }
    }

    .tile-label {
      color: var(--td-text-color-secondary);
      font: var(--td-font-body-small);
    }
  }
}

.group {
  overflow: hidden;
  border-radius: var(--td-radius-large);
  background: var(--td-bg-color-container);

  .group-title {
    padding: var(--td-comp-paddingTB-s) var(--td-comp-paddingLR-l) 0;
    color: var(--td-text-color-placeholder);
    font: var(--td-font-body-small);
  }

  .group-body {
    padding: 0 var(--td-comp-paddingLR-l);
  }

  .row {
    display: flex;
    align-items: center;
    gap: var(--td-comp-margin-xs);
    min-height: 52px;
    cursor: pointer;

    & + .row {
      border-top: 1px solid var(--td-component-stroke);
    }

    &-label {
      color: var(--td-text-color-primary);
      font: var(--td-font-body-medium);
    }

    &-value {
      margin-left: auto;
      color: var(--td-text-color-placeholder);
      font: var(--td-font-body-medium);
    }

    &-arrow {
      margin-left: auto;
      color: var(--td-text-color-placeholder);
    }

    &-value + &-arrow {
      margin-left: 0;
    }
  }
}

.footer {
  padding-top: var(--td-comp-paddingTB-s);
  text-align: center;
  color: var(--td-text-color-placeholder);
  font: var(--td-font-body-small);
}

// ---- bottom sheet (teleported outside .mine, keep selectors top level) ----
.sheet-mask {
  position: fixed;
  inset: 0;
  z-index: 2500;
  display: flex;
  flex-direction: column;
  justify-content: flex-end;
  background: var(--td-mask-disabled);
}

.sheet {
  display: flex;
  flex-direction: column;
  max-height: 70vh;
  padding: var(--td-comp-paddingTB-l) 0 calc(var(--td-comp-paddingTB-l) + env(safe-area-inset-bottom, 0));
  border-radius: var(--td-radius-l) var(--td-radius-l) 0 0;
  background: var(--td-bg-color-container);
}

.sheet-head {
  display: flex;
  align-items: center;
  padding: 0 var(--td-comp-paddingLR-l) var(--td-comp-paddingTB-m);

  .sheet-title {
    color: var(--td-text-color-primary);
    font: var(--td-font-title-medium);
    font-weight: 600;
  }

  .sheet-close {
    margin-left: auto;
    color: var(--td-text-color-placeholder);
    cursor: pointer;
  }
}

.sheet-body {
  overflow-y: auto;
  padding: 0 var(--td-comp-paddingLR-s);

  .sheet-option {
    display: flex;
    align-items: center;
    padding: var(--td-comp-paddingTB-m) var(--td-comp-paddingLR-l);
    border-radius: var(--td-radius-medium);
    cursor: pointer;

    &:active {
      background: var(--td-bg-color-secondarycontainer);
    }

    .option-label {
      color: var(--td-text-color-primary);
      font: var(--td-font-body-medium);
    }

    .option-check {
      margin-left: auto;
      color: var(--td-brand-color);
    }

    .row-arrow {
      margin-left: auto;
      color: var(--td-text-color-placeholder);
    }
  }

  .about {
    padding: var(--td-comp-paddingTB-l) var(--td-comp-paddingLR-l);
    text-align: center;

    .about-name {
      color: var(--td-text-color-primary);
      font: var(--td-font-title-large);
      font-weight: 700;
    }

    .about-version {
      margin-top: var(--td-comp-margin-xs);
      color: var(--td-text-color-placeholder);
      font: var(--td-font-body-small);
    }
  }
}
</style>
