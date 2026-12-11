<template>
  <div class="home">
    <!-- Channel tabs: 推荐 + the site's major classes, iQiyi-style -->
    <div class="channel-bar">
      <!-- Site entry: current source avatar; opens the site drawer. -->
      <div
        v-if="siteConfig.list.length"
        class="site-entry"
        :aria-label="$t('pages.home.site.title')"
        @click="siteDrawer.visible = true"
      >
        <span class="site-entry-avatar">{{ siteInitial || '站' }}</span>
        <chevron-down-icon class="site-entry-chevron" />
      </div>
      <div class="channel-scroll">
        <span
          v-for="channel in channels"
          :key="channel.id"
          class="channel-item"
          :class="{ 'channel-item--active': channel.id === activeChannel }"
          @click="onChannelChange(channel.id)"
        >
          {{ channel.name }}
        </span>
      </div>
    </div>

    <div class="home-scroll">
      <!-- 推荐聚合流:hero + 快捷入口 + 横滑行 + 网格 -->
      <template v-if="activeChannel === REC_TAG">
        <template v-if="feedStatus === 'ready'">
          <div v-if="feed.hero" class="hero" @click="playEvent(feed.hero)">
            <t-image
              class="hero-img"
              :src="feed.hero.vod_pic"
              :lazy="true"
              fit="cover"
              :loading="renderDefaultLazy"
              :error="renderDefaultLazy"
            />
            <div class="hero-scrim"></div>
            <div v-if="feed.hero.vod_remarks" class="hero-tag txthide txthide1">{{ feed.hero.vod_remarks }}</div>
            <div class="hero-text">
              <div class="hero-title">{{ feed.hero.vod_name }}</div>
              <div class="hero-sub txthide txthide1">{{ feed.hero.vod_blurb || feed.hero.vod_class }}</div>
            </div>
          </div>

          <div class="quick-row">
            <div class="quick-item" @click="openSheet('history')">
              <span class="quick-icon quick-icon--brand"><time-icon /></span>
              <span class="quick-label">{{ $t('pages.home.quick.history') }}</span>
            </div>
            <div class="quick-item" @click="openSheet('star')">
              <span class="quick-icon"><star-icon /></span>
              <span class="quick-label">{{ $t('pages.home.quick.star') }}</span>
            </div>
            <div class="quick-item" @click="router.push('/film')">
              <span class="quick-icon"><menu-icon /></span>
              <span class="quick-label">{{ $t('pages.home.quick.library') }}</span>
            </div>
          </div>

          <div v-if="feed.hot.length" class="section">
            <div class="section-head">
              <span class="section-title">{{ $t('pages.home.section.hot') }}</span>
            </div>
            <div class="h-row">
              <div v-for="item in feed.hot" :key="item.vod_id" class="h-card" @click="playEvent(item)">
                <div class="h-card-img">
                  <t-image
                    class="card-img"
                    :src="item.vod_pic"
                    :lazy="true"
                    fit="cover"
                    :loading="renderDefaultLazy"
                    :error="renderDefaultLazy"
                  />
                  <span v-if="item.vod_remarks" class="img-tag txthide txthide1">{{ item.vod_remarks }}</span>
                </div>
                <div class="h-card-title txthide txthide1">{{ item.vod_name }}</div>
              </div>
            </div>
          </div>

          <div v-for="section in feed.sections" :key="section.id" class="section">
            <div class="section-head">
              <span class="section-title">{{ $t('pages.home.section.latest', { name: section.name }) }}</span>
              <span class="section-more" @click="onChannelChange(section.id)">
                {{ $t('pages.home.section.more') }}<chevron-right-icon />
              </span>
            </div>
            <div class="h-row">
              <div v-for="item in section.list" :key="item.vod_id" class="h-card" @click="playEvent(item)">
                <div class="h-card-img">
                  <t-image
                    class="card-img"
                    :src="item.vod_pic"
                    :lazy="true"
                    fit="cover"
                    :loading="renderDefaultLazy"
                    :error="renderDefaultLazy"
                  />
                  <span v-if="item.vod_remarks" class="img-tag txthide txthide1">{{ item.vod_remarks }}</span>
                </div>
                <div class="h-card-title txthide txthide1">{{ item.vod_name }}</div>
              </div>
            </div>
          </div>

          <div v-if="feed.guess.length" class="section">
            <div class="section-head">
              <span class="section-title">{{ $t('pages.home.section.guess') }}</span>
            </div>
            <div class="g-grid">
              <div v-for="item in feed.guess" :key="item.vod_id" class="g-card" @click="playEvent(item)">
                <div class="g-card-img">
                  <t-image
                    class="card-img"
                    :src="item.vod_pic"
                    :lazy="true"
                    fit="cover"
                    :loading="renderDefaultLazy"
                    :error="renderDefaultLazy"
                  />
                  <span v-if="item.vod_remarks" class="img-tag txthide txthide1">{{ item.vod_remarks }}</span>
                </div>
                <div class="g-card-title txthide txthide1">{{ item.vod_name }}</div>
              </div>
            </div>
          </div>

          <div v-if="!feed.hero && !feed.hot.length && !feed.sections.length && !feed.guess.length" class="feed-empty">
            <t-empty :description="$t('pages.home.empty.feed')" />
          </div>
          <div v-else class="scroll-tail"></div>
        </template>

        <!-- 首帧骨架 -->
        <div v-else-if="feedStatus === 'loading'" class="feed-skeleton">
          <t-skeleton :row-col="SKELETON_HERO" animation="gradient" />
          <t-skeleton :row-col="SKELETON_ROW" animation="gradient" />
          <t-skeleton :row-col="SKELETON_ROW" animation="gradient" />
        </div>

        <div v-else class="feed-empty">
          <t-empty :description="$t('pages.home.empty.feed')" />
          <t-button variant="outline" size="small" @click="loadFeed">{{ $t('pages.home.empty.retry') }}</t-button>
        </div>
      </template>

      <!-- 分类频道:海报墙 + 无限加载 -->
      <template v-else>
        <div class="g-grid g-grid--channel" :class="{ 'g-grid--two': isShortChannel }">
          <div v-for="item in grid.list" :key="item.vod_id" class="g-card" @click="playEvent(item)">
            <div class="g-card-img">
              <t-image
                class="card-img"
                :src="item.vod_pic"
                :lazy="true"
                fit="cover"
                :loading="renderDefaultLazy"
                :error="renderDefaultLazy"
              />
              <span v-if="item.vod_remarks" class="img-tag txthide txthide1">{{ item.vod_remarks }}</span>
            </div>
            <div class="g-card-title txthide txthide1">{{ item.vod_name }}</div>
          </div>
        </div>
        <infinite-loading :identifier="grid.identifier" :duration="200" @infinite="loadMoreGrid">
          <template #complete>{{ $t('common.infiniteLoading.complete') }}</template>
          <template #error>{{ $t('common.infiniteLoading.error') }}</template>
        </infinite-loading>
      </template>
    </div>

    <!-- 观看历史 / 收藏 底部弹层 -->
    <teleport to="body">
      <div v-if="sheet.visible" class="sheet-mask" @click.self="closeSheet">
        <div class="sheet">
          <div class="sheet-head">
            <span class="sheet-title">{{ $t(`pages.home.sheet.${sheet.type}`) }}</span>
            <close-icon class="sheet-close" @click="closeSheet" />
          </div>
          <t-loading :loading="sheet.loading" show-overlay>
            <div class="sheet-body">
              <template v-if="sheet.list.length">
                <div v-for="(item, index) in sheet.list" :key="index" class="sheet-item" @click="playSheetItem(item)">
                  <div class="sheet-item-name txthide txthide1">{{ item.videoName }}</div>
                  <div class="sheet-item-sub txthide txthide1">
                    {{ item.relateSite?.name || item.remark || '' }}
                  </div>
                </div>
              </template>
              <t-empty v-else-if="!sheet.loading" :description="$t('pages.home.sheet.noRecord')" />
            </div>
          </t-loading>
        </div>
      </div>
    </teleport>

    <!-- 站点抽屉:切换数据源 -->
    <t-drawer v-model:visible="siteDrawer.visible" placement="left" size="78%" :header="$t('pages.home.site.title')">
      <div class="site-drawer-list">
        <div
          v-for="(site, index) in siteConfig.list"
          :key="site.id"
          class="site-card"
          :class="{ 'site-card--active': site.id === siteConfig.default?.id }"
          @click="onSiteSwitch(site)"
        >
          <span class="site-avatar" :style="{ background: SITE_COLORS[index % SITE_COLORS.length] }">
            {{ site.name.slice(0, 1) }}
          </span>
          <div class="site-meta">
            <div class="site-name txthide txthide1">{{ site.name }}</div>
            <div class="site-sub txthide txthide1">{{ siteSubtitle(site) }}</div>
          </div>
          <check-icon v-if="site.id === siteConfig.default?.id" class="site-check" />
        </div>
      </div>
      <template #footer>
        <t-button class="site-manage" variant="outline" block @click="goManage">
          <template #icon><add-icon /></template>
          {{ $t('pages.home.site.manage') }}
        </t-button>
      </template>
    </t-drawer>

    <!-- 无站点引导 -->
    <t-dialog
      :visible="feedStatus === 'noConfig'"
      :header="$t('pages.home.empty.noSite')"
      :confirm-btn="{ content: $t('pages.home.empty.goConfig'), theme: 'primary' }"
      :cancel-btn="null"
      :close-on-overlay-click="false"
      @confirm="goManage"
    />

    <t-loading :attach="`.${attachContent}`" size="medium" :loading="playLoading" />
  </div>
</template>
<script setup lang="tsx">
import 'v3-infinite-loading/lib/style.css';

import { SITE_TYPE } from '@shared/config/film';
import { isArray, isArrayEmpty, isNil, isObject, isObjectEmpty } from '@shared/modules/validate';
import type { ICmsInfo } from '@shared/types/cms';
import type { IModels } from '@shared/types/db';
import {
  AddIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronRightIcon,
  CloseIcon,
  MenuIcon,
  StarIcon,
  TimeIcon,
} from 'tdesign-icons-vue-next';
import { MessagePlugin } from 'tdesign-vue-next';
import InfiniteLoading from 'v3-infinite-loading';
import type { StateHandler as ILoadStateHandler } from 'v3-infinite-loading/lib/types';
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';

import { fetchCmsCategory, fetchCmsDetail, fetchCmsHome, fetchSiteActive, putSiteDefault } from '@/api/film';
import { fetchHistoryPage, fetchStarPage } from '@/api/moment';
import { emitterChannel } from '@/config/emitterChannel';
import { attachContent } from '@/config/global';
import { t } from '@/locales';
import { usePlayerStore } from '@/store';
import emitter from '@/utils/emitter';

defineOptions({
  name: 'HomeView',
});

const REC_TAG = '__rec__';
// The feed's "latest in X" blocks use this keyword shortlist, first match per
// keyword — one request per block, so it stays small. The channel bar itself
// shows the site's own full class list (see toChannels).
const SECTION_KEYWORDS = ['电影', '剧集', '连续剧', '动漫', '动画', '综艺', '短剧'];
const HOT_COUNT = 8;
const GUESS_COUNT = 12;
const SECTION_COUNT = 12;
const MAX_SECTIONS = 5;

const SKELETON_HERO = [{ width: '100%', height: '190px' }];
const SKELETON_ROW = [
  { width: '60%', height: '16px' },
  { width: '100%', height: '96px' },
];

const router = useRouter();
const storePlayer = usePlayerStore();

// Neutral block while an image loads — the LazyBg logo reads as a broken asset.
// Inline styles: the factory renders inside TDesign Image, where this SFC's
// scoped class may not reach the VNode.
const renderDefaultLazy = () => (
  <div style={{ width: '100%', height: '100%', background: 'var(--td-bg-color-secondarycontainer)' }} />
);

const siteConfig = ref<{ default: IModels['site'] | null; list: Array<IModels['site']> }>({
  default: null,
  list: [],
});
const feedStatus = ref<'loading' | 'ready' | 'noConfig' | 'error'>('loading');
const channels = ref<Array<{ id: string; name: string }>>([]);
const activeChannel = ref(REC_TAG);
// Short-drama cards carry long titles; two wider columns fit them without
// horizontal overflow (the default three-column wall stayed for other channels).
const isShortChannel = computed(() => {
  const channel = channels.value.find((item) => item.id === activeChannel.value);
  return !!channel?.name.includes('短剧');
});

const feed = ref<{
  hero: ICmsInfo | null;
  hot: Array<ICmsInfo>;
  guess: Array<ICmsInfo>;
  sections: Array<{ id: string; name: string; list: Array<ICmsInfo> }>;
}>({ hero: null, hot: [], guess: [], sections: [] });

const grid = ref({
  list: [] as Array<ICmsInfo>,
  pageIndex: 1,
  total: 0,
  status: 'loading' as 'loading' | 'noMore' | 'error',
  identifier: Date.now(),
});

const sheet = ref({
  visible: false,
  type: 'history' as 'history' | 'star',
  loading: false,
  list: [] as Array<ISheetRow>,
});

const playLoading = ref(false);

const siteDrawer = ref({ visible: false });

// Gradient avatars for the site drawer, assigned by list order.
const SITE_COLORS = [
  'linear-gradient(135deg, #ff7a45, #f5222d)',
  'linear-gradient(135deg, #40a9ff, #096dd9)',
  'linear-gradient(135deg, #73d13d, #389e0d)',
  'linear-gradient(135deg, #ffc53d, #d48806)',
  'linear-gradient(135deg, #9254de, #531dab)',
  'linear-gradient(135deg, #36cfc9, #08979c)',
];

const SITE_TYPE_LABEL_KEY: Record<number, string> = {
  [SITE_TYPE.T0_XML]: 't0-xml',
  [SITE_TYPE.T1_JSON]: 't1-json',
  [SITE_TYPE.T4_DRPYJS0]: 't4-drpy_js0',
  [SITE_TYPE.T4_DRPYS]: 't4-drpys',
  [SITE_TYPE.T3_DRPY]: 't3-js_drpy',
  [SITE_TYPE.T4_CATVOD]: 't4-catvod',
  [SITE_TYPE.T3_XBPQ]: 't3-csp_xbpq',
  [SITE_TYPE.T3_XYQ]: 't3-csp_xyq',
  [SITE_TYPE.T3_APPYSV2]: 't3-csp_appysv2',
  [SITE_TYPE.T3_PY]: 't3-py',
  [SITE_TYPE.T3_CATOPEN]: 't3-js_catopen',
  [SITE_TYPE.T3_ALIST]: 't3-alist',
  [SITE_TYPE.T3_APPGET]: 't3-csp_appget',
  [SITE_TYPE.T3_APPQI]: 't3-csp_appqi',
  [SITE_TYPE.T3_APPFOX]: 't3-csp_appfox',
};

const siteInitial = computed(() => siteConfig.value.default?.name?.slice(0, 1) ?? '');

const siteTypeLabel = (site: IModels['site']) => {
  const key = SITE_TYPE_LABEL_KEY[site.type];
  return key ? t(`pages.film.field.typeMap.${key}`) : '';
};

const siteHost = (site: IModels['site']) => {
  if (!site.api) return '';
  try {
    return new URL(site.api).hostname;
  } catch {
    // Local plugin sources carry no parseable URL.
    return '';
  }
};

const siteSubtitle = (site: IModels['site']) => [siteTypeLabel(site), siteHost(site)].filter(Boolean).join(' · ');

const onSiteSwitch = async (site: IModels['site']) => {
  siteDrawer.value.visible = false;
  if (site.id === siteConfig.value.default?.id) return;
  siteConfig.value.default = site;
  putSiteDefault(site.id).catch((error: unknown) => {
    console.error('Failed to persist default site:', error);
  });
  resetGrid();
  await loadFeed();
};

const goManage = () => {
  siteDrawer.value.visible = false;
  // Deep link straight into the site table instead of the 「我的」 landing.
  router.push({ path: '/setting', query: { section: 'filmSource' } });
};

interface ISheetRow {
  videoId: string | number;
  videoName: string;
  remark?: string;
  relateSite?: IModels['site'];
}

// ---------------------------------------------------------------------------
// data

const getSites = async (): Promise<boolean> => {
  const resp = await fetchSiteActive();
  siteConfig.value.list = resp?.list ?? [];
  // The film page keeps its site selection in memory only, so the backend
  // "default" stays empty until something persists it. Never block the feed
  // on that — fall back to the first active site.
  siteConfig.value.default = resp?.default?.id ? resp.default : (siteConfig.value.list[0] ?? null);
  return !isNil(siteConfig.value.default) && !isArrayEmpty(siteConfig.value.list);
};

// Every site brings its own class list — keep all of it, in site order.
const toChannels = (classes: Array<{ type_id: string; type_name: string }>) => {
  const seen = new Set<string>();
  return classes.reduce<Array<{ id: string; name: string }>>((channels, cls) => {
    if (cls.type_name && !isNil(cls.type_id) && !seen.has(cls.type_id)) {
      seen.add(cls.type_id);
      channels.push({ id: cls.type_id, name: cls.type_name });
    }
    return channels;
  }, []);
};

const pickSectionChannels = (classes: Array<{ type_id: string; type_name: string }>) => {
  const picked: Array<{ id: string; name: string }> = [];
  SECTION_KEYWORDS.forEach((kw) => {
    if (picked.length >= MAX_SECTIONS) return;
    const hit = classes.find((cls) => cls.type_name.includes(kw) && !picked.some((p) => p.id === cls.type_id));
    if (hit) picked.push({ id: hit.type_id, name: hit.type_name });
  });
  return picked;
};

const loadFeed = async () => {
  const source = siteConfig.value.default;
  if (isNil(source)) return;

  feedStatus.value = 'loading';
  feed.value = { hero: null, hot: [], guess: [], sections: [] };

  try {
    const homeResp = await fetchCmsHome({ uuid: source.id });
    const classes: Array<{ type_id: string; type_name: string }> = isArray(homeResp.class) ? homeResp.class : [];
    channels.value = [{ id: REC_TAG, name: t('pages.home.channel.rec') }, ...toChannels(classes)];
    activeChannel.value = REC_TAG;

    const sectionChannels = pickSectionChannels(classes);
    const settled = await Promise.allSettled([
      fetchCmsCategory({ uuid: source.id, tid: '', page: 1 }),
      ...sectionChannels.map((channel) => fetchCmsCategory({ uuid: source.id, tid: channel.id, page: 1 })),
    ]);

    const recList = settled[0].status === 'fulfilled' && isArray(settled[0].value?.list) ? settled[0].value.list : [];
    const sections = sectionChannels
      .map((channel, idx) => {
        const res = settled[idx + 1];
        const list = res?.status === 'fulfilled' && isArray(res.value?.list) ? res.value.list : [];
        return { id: channel.id, name: channel.name, list: list.slice(0, SECTION_COUNT) };
      })
      .filter((section) => !isArrayEmpty(section.list));

    feed.value = {
      hero: recList[0] ?? sections[0]?.list[0] ?? null,
      hot: recList.slice(1, HOT_COUNT + 1),
      guess: recList.slice(HOT_COUNT + 1, HOT_COUNT + 1 + GUESS_COUNT),
      sections,
    };
    feedStatus.value = 'ready';
  } catch (error) {
    console.error('Failed to load home feed:', error);
    feedStatus.value = 'error';
  }
};

const resetGrid = () => {
  grid.value = { list: [], pageIndex: 1, total: 0, status: 'loading', identifier: Date.now() };
};

const loadMoreGrid = async (state?: ILoadStateHandler) => {
  const source = siteConfig.value.default;
  if (isNil(source) || activeChannel.value === REC_TAG) return;

  try {
    const resp = await fetchCmsCategory({
      uuid: source.id,
      tid: activeChannel.value,
      page: grid.value.pageIndex,
    });
    const list = isArray(resp?.list) ? resp.list : [];
    if (isArrayEmpty(list)) {
      grid.value.status = 'noMore';
      state?.complete();
      if (grid.value.pageIndex === 1) grid.value.status = 'noMore';
      return;
    }
    grid.value.list.push(...list);
    if (resp.total) grid.value.total = resp.total;
    grid.value.pageIndex++;
    state?.loaded();
    if (grid.value.total && grid.value.list.length >= grid.value.total) {
      grid.value.status = 'noMore';
      state?.complete();
    }
  } catch (error) {
    console.error('Failed to load channel grid:', error);
    grid.value.status = 'error';
    state?.error();
  }
};

const onChannelChange = (id: string) => {
  if (id === activeChannel.value) return;
  activeChannel.value = id;
  if (id !== REC_TAG) {
    resetGrid();
  }
};

// ---------------------------------------------------------------------------
// play

const playWithInfo = (info: ICmsInfo, site: IModels['site']) => {
  storePlayer.updateConfig({
    type: 'film',
    status: true,
    data: {
      info,
      extra: {
        active: site,
        site: siteConfig.value.list,
      },
    },
  });
  router.push({ path: '/player' });
};

const playCore = async (site: IModels['site'], vodId: string | number, fallbackName?: string) => {
  const resp = await fetchCmsDetail({ uuid: site.id, ids: vodId });
  const raw = isArray(resp?.list) && !isArrayEmpty(resp.list) ? resp.list[0] : null;
  if (!raw || !isObject(raw.vod_episode) || isObjectEmpty(raw.vod_episode as Record<string, unknown>)) {
    MessagePlugin.warning(t('pages.home.message.noDetailInfo'));
    return;
  }
  playWithInfo(
    {
      ...raw,
      ...(raw.vod_id ? {} : { vod_id: vodId }),
      ...(raw.vod_name ? {} : { vod_name: fallbackName ?? '' }),
    } as ICmsInfo,
    site,
  );
};

const playEvent = async (item: ICmsInfo & { vod_tag?: string }) => {
  if (['folder', 'action'].includes(item.vod_tag ?? '')) {
    // Deep folder/action browsing stays on the library tab for now.
    router.push('/film');
    return;
  }
  playLoading.value = true;
  try {
    await playCore(siteConfig.value.default!, item.vod_id, item.vod_name);
  } catch (error) {
    console.error('Failed to play:', error);
    MessagePlugin.error(`${t('common.error')}: ${(error as Error).message}`);
  } finally {
    playLoading.value = false;
  }
};

const playSheetItem = async (item: ISheetRow) => {
  if (isNil(item.relateSite)) {
    MessagePlugin.warning(t('pages.film.message.noSiteInfo'));
    return;
  }
  playLoading.value = true;
  try {
    closeSheet();
    await playCore(item.relateSite, item.videoId, item.videoName);
  } catch (error) {
    console.error('Failed to play sheet item:', error);
    MessagePlugin.error(`${t('common.error')}: ${(error as Error).message}`);
  } finally {
    playLoading.value = false;
  }
};

// ---------------------------------------------------------------------------
// sheets

const openSheet = async (type: 'history' | 'star') => {
  sheet.value = { visible: true, type, loading: true, list: [] };
  try {
    const resp =
      type === 'history'
        ? await fetchHistoryPage({ pageNum: 1, pageSize: 30, type: [1] })
        : await fetchStarPage({ pageNum: 1, pageSize: 30 });
    sheet.value.list = (isArray(resp?.list) ? resp.list : []) as Array<ISheetRow>;
  } catch (error) {
    console.error('Failed to load sheet list:', error);
  } finally {
    sheet.value.loading = false;
  }
};

const closeSheet = () => {
  sheet.value.visible = false;
};

// ---------------------------------------------------------------------------
// lifecycle

onMounted(async () => {
  // Searching from the layout header lands on the library tab, whose grid
  // renders the results (film page owns the search flow).
  emitter.off(emitterChannel.SEARCH_FILM_RECOMMEND, onSearchRecommend);
  emitter.on(emitterChannel.SEARCH_FILM_RECOMMEND, onSearchRecommend);

  try {
    const hasSite = await getSites();
    if (!hasSite) {
      feedStatus.value = 'noConfig';
      return;
    }
    await loadFeed();
  } catch (error) {
    console.error('Failed to init home:', error);
    feedStatus.value = 'error';
  }
});

const onSearchRecommend = () => {
  router.push('/film');
};
</script>
<style lang="less" scoped>
.home {
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--td-bg-color-page);

  .channel-bar {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    background: var(--td-bg-color-page);

    .site-entry {
      flex: 0 0 auto;
      display: inline-flex;
      align-items: center;
      gap: 2px;
      margin-left: var(--td-comp-margin-l);
      cursor: pointer;

      .site-entry-avatar {
        width: calc(var(--td-comp-size-xxxs) + var(--td-comp-size-xs));
        height: calc(var(--td-comp-size-xxxs) + var(--td-comp-size-xs));
        border-radius: var(--td-radius-circle);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: linear-gradient(135deg, #ff7a45, #f5222d);
        color: var(--td-text-color-anti);
        font-size: var(--td-font-size-body-medium);
        font-weight: 700;
      }

      .site-entry-chevron {
        font-size: var(--td-font-size-body-small);
        color: var(--td-text-color-placeholder);
      }
    }

    .channel-scroll {
      display: flex;
      gap: var(--td-comp-margin-l);
      align-items: center;
      padding: var(--td-comp-paddingTB-s) var(--td-comp-paddingLR-l);
      overflow-x: auto;
      scrollbar-width: none;

      &::-webkit-scrollbar {
        display: none;
      }
    }

    .channel-item {
      flex: 0 0 auto;
      font-size: var(--td-font-size-title-medium);
      color: var(--td-text-color-secondary);
      padding-bottom: var(--td-comp-paddingTB-xs);
      position: relative;

      &--active {
        color: var(--td-text-color-primary);
        font-weight: 700;

        &::after {
          content: '';
          position: absolute;
          left: 50%;
          transform: translateX(-50%);
          bottom: 0;
          width: var(--td-size-8);
          height: 3px;
          border-radius: var(--td-radius-round);
          background: var(--td-brand-color);
        }
      }
    }
  }

  .home-scroll {
    flex: 1;
    min-height: 0;
    overflow: hidden auto;
    overscroll-behavior: contain;
  }

  // ---- hero ----
  .hero {
    position: relative;
    margin: var(--td-comp-margin-s) var(--td-comp-margin-l) 0;
    border-radius: var(--td-radius-large);
    overflow: hidden;
    aspect-ratio: 16 / 9;
    cursor: pointer;

    .hero-img {
      position: absolute;
      inset: 0;

      :deep(img) {
        width: 100%;
        height: 100%;
      }
    }

    .hero-scrim {
      position: absolute;
      inset: 0;
      background: linear-gradient(
        180deg,
        transparent 20%,
        color-mix(in srgb, var(--td-bg-color-page) 30%, transparent) 65%,
        color-mix(in srgb, var(--td-bg-color-page) 92%, transparent)
      );
    }

    .hero-tag {
      position: absolute;
      top: var(--td-comp-margin-s);
      right: var(--td-comp-margin-s);
      max-width: 40%;
      padding: 2px var(--td-comp-paddingLR-s);
      border-radius: var(--td-radius-round);
      background: var(--td-mask-active);
      color: var(--td-text-color-anti);
      font-size: var(--td-font-size-body-small);
    }

    .hero-text {
      position: absolute;
      left: var(--td-comp-paddingLR-l);
      right: var(--td-comp-paddingLR-l);
      bottom: var(--td-comp-paddingTB-l);

      .hero-title {
        color: var(--td-text-color-primary);
        font-size: var(--td-font-size-title-extraLarge);
        font-weight: 700;
      }

      .hero-sub {
        margin-top: var(--td-comp-margin-s);
        color: var(--td-text-color-secondary);
        font-size: var(--td-font-size-body-small);
      }
    }
  }

  // ---- quick entries ----
  .quick-row {
    display: flex;
    justify-content: space-around;
    padding: var(--td-comp-paddingTB-l) var(--td-comp-paddingLR-l) var(--td-comp-paddingTB-s);

    .quick-item {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--td-comp-margin-s);
      cursor: pointer;

      .quick-icon {
        width: calc(var(--td-comp-size-xxxl) - var(--td-comp-size-xxxs));
        height: calc(var(--td-comp-size-xxxl) - var(--td-comp-size-xxxs));
        border-radius: var(--td-radius-large);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        background: var(--td-bg-color-secondarycontainer);
        color: var(--td-text-color-secondary);
        font-size: var(--td-font-size-title-large);

        &--brand {
          background: var(--td-brand-color);
          color: var(--td-text-color-anti);
        }
      }

      .quick-label {
        font-size: var(--td-font-size-body-small);
        color: var(--td-text-color-secondary);
      }
    }
  }

  // ---- sections ----
  .section {
    margin-top: var(--td-comp-margin-l);

    .section-head {
      display: flex;
      align-items: center;
      padding: 0 var(--td-comp-paddingLR-l) var(--td-comp-paddingTB-s);

      .section-title {
        font-size: var(--td-font-size-title-large);
        font-weight: 700;
        color: var(--td-text-color-primary);
      }

      .section-more {
        margin-left: auto;
        display: inline-flex;
        align-items: center;
        gap: 2px;
        color: var(--td-text-color-placeholder);
        font-size: var(--td-font-size-body-small);
        cursor: pointer;
      }
    }
  }

  .h-row {
    display: flex;
    gap: var(--td-comp-margin-s);
    padding: 0 var(--td-comp-paddingLR-l);
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }

    .h-card {
      flex: 0 0 44%;

      .h-card-img {
        position: relative;
        aspect-ratio: 16 / 10.5;
        border-radius: var(--td-radius-medium);
        overflow: hidden;
      }

      .h-card-title {
        margin-top: var(--td-comp-margin-s);
        font-size: var(--td-font-size-body-medium);
        color: var(--td-text-color-primary);
      }
    }
  }

  .g-grid {
    display: grid;
    // minmax(0, ...) stops long titles from widening a column past the screen.
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--td-comp-margin-l) var(--td-comp-margin-s);
    padding: 0 var(--td-comp-paddingLR-l);

    &--channel {
      padding-top: var(--td-comp-paddingTB-s);
    }

    &--two {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    .g-card {
      min-width: 0;

      .g-card-img {
        position: relative;
        aspect-ratio: 2 / 2.9;
        border-radius: var(--td-radius-medium);
        overflow: hidden;
      }

      .g-card-title {
        margin-top: var(--td-comp-margin-s);
        font-size: var(--td-font-size-body-medium);
        color: var(--td-text-color-primary);
      }
    }
  }

  .card-img {
    width: 100%;
    height: 100%;

    :deep(img) {
      width: 100%;
      height: 100%;
    }
  }

  .img-tag {
    position: absolute;
    left: var(--td-comp-margin-xs);
    bottom: var(--td-comp-margin-xs);
    max-width: 85%;
    padding: 1px var(--td-comp-paddingLR-s);
    border-radius: var(--td-radius-default);
    background: var(--td-mask-active);
    color: var(--td-text-color-anti);
    font-size: var(--td-font-size-body-small);
  }

  .feed-skeleton {
    padding: var(--td-comp-paddingTB-l) var(--td-comp-paddingLR-l);
    display: flex;
    flex-direction: column;
    gap: var(--td-comp-margin-l);
  }

  .feed-empty {
    padding: var(--td-comp-paddingTB-xxl) 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--td-comp-margin-l);
  }

  .scroll-tail {
    height: var(--td-comp-paddingTB-xxl);
  }
}

// ---- bottom sheet (teleported outside .home, keep selectors top level) ----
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
  background: var(--td-bg-color-container);
  border-radius: var(--td-radius-l) var(--td-radius-l) 0 0;
  padding: var(--td-comp-paddingTB-l) var(--td-comp-paddingLR-l)
    calc(var(--td-comp-paddingTB-l) + env(safe-area-inset-bottom, 0));

  .sheet-head {
    display: flex;
    align-items: center;
    padding-bottom: var(--td-comp-paddingTB-m);

    .sheet-title {
      font-size: var(--td-font-size-title-large);
      font-weight: 700;
    }

    .sheet-close {
      margin-left: auto;
      color: var(--td-text-color-placeholder);
      cursor: pointer;
    }
  }

  .sheet-body {
    max-height: 55vh;
    overflow-y: auto;

    .sheet-item {
      padding: var(--td-comp-paddingTB-m) var(--td-comp-paddingLR-s);
      border-radius: var(--td-radius-medium);
      cursor: pointer;

      .sheet-item-name {
        font-size: var(--td-font-size-body-large);
        color: var(--td-text-color-primary);
      }

      .sheet-item-sub {
        margin-top: var(--td-comp-margin-xs);
        font-size: var(--td-font-size-body-small);
        color: var(--td-text-color-placeholder);
      }

      &:active {
        background: var(--td-bg-color-secondarycontainer);
      }
    }
  }
}

// ---- site drawer (teleported outside .home, keep selectors top level) ----
.site-drawer-list {
  display: flex;
  flex-direction: column;
  gap: var(--td-comp-margin-s);
  padding: var(--td-comp-paddingTB-s) var(--td-comp-paddingLR-m);

  .site-card {
    display: flex;
    align-items: center;
    gap: var(--td-comp-margin-m);
    padding: var(--td-comp-paddingTB-m) var(--td-comp-paddingLR-m);
    border-radius: var(--td-radius-medium);
    cursor: pointer;

    &--active {
      background: var(--td-brand-color-light);
    }

    &:active {
      background: var(--td-bg-color-secondarycontainer);
    }

    .site-avatar {
      flex: 0 0 auto;
      width: var(--td-comp-size-xl);
      height: var(--td-comp-size-xl);
      border-radius: var(--td-radius-circle);
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--td-text-color-anti);
      font-size: var(--td-font-size-title-medium);
      font-weight: 700;
    }

    .site-meta {
      flex: 1;
      min-width: 0;

      .site-name {
        font-size: var(--td-font-size-body-large);
        font-weight: 600;
        color: var(--td-text-color-primary);
      }

      .site-sub {
        margin-top: 2px;
        font-size: var(--td-font-size-body-small);
        color: var(--td-text-color-placeholder);
      }
    }

    .site-check {
      flex: 0 0 auto;
      color: var(--td-brand-color);
      font-size: var(--td-font-size-title-medium);
    }
  }
}

.site-manage {
  width: 100%;
}
</style>
