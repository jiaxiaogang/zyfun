import Layout from '@/layouts/index.vue';
import { isMobile } from '@/utils/platform';
import { isProd } from '@/utils/systemInfo';

export default [
  {
    path: '/',
    name: 'Base',
    redirect: isMobile ? '/home' : '/film',
    component: Layout,
    children: [
      // Mobile home: the iQiyi-style recommendation feed (hero + channel
      // tabs + horizontal rows). Desktop keeps /film as its entry — this
      // route is folded out of the desktop build.
      ...(isMobile
        ? [
            {
              path: 'home',
              name: 'Home',
              meta: {
                title: {
                  'zh-CN': '首页',
                  'zh-TW': '首頁',
                  'en-US': 'Home',
                },
                icon: 'home',
                orderNo: -1,
              },
              component: () => import('@/pages/home/index.vue'),
            },
          ]
        : []),
      {
        path: 'film',
        name: 'Film',
        meta: {
          title: {
            'zh-CN': '影视',
            'zh-TW': '影視',
            'en-US': 'Film',
          },
          // On mobile this route is the library tab behind the home feed.
          mobileTitle: {
            'zh-CN': '片库',
            'zh-TW': '片庫',
            'en-US': 'Library',
          },
          icon: 'movie-clapper',
        },
        component: () => import('@/pages/film/index.vue'),
      },
      // Mobile (Android WebView) drops the desktop-only tabs: live,
      // moment, test and lab. parse/setting/player stay for the v1
      // viewing flow; browser returns in M2 with the native bridge.
      ...(!isMobile
        ? [
            {
              path: 'live',
              name: 'Live',
              meta: {
                title: {
                  'zh-CN': '直播',
                  'zh-TW': '直播',
                  'en-US': 'Live',
                },
                icon: 'tv-1',
              },
              component: () => import('@/pages/live/index.vue'),
            },
            {
              path: 'moment',
              name: 'Moment',
              meta: {
                title: {
                  'zh-CN': '过刻',
                  'zh-TW': '過刻',
                  'en-US': 'Moment',
                },
                icon: 'compass',
              },
              component: () => import('@/pages/moment/index.vue'),
            },
            {
              path: 'test',
              name: 'Test',
              meta: {
                title: {
                  'zh-CN': '测试',
                  'zh-TW': '測試',
                  'en-US': 'Test',
                },
                icon: 'fill-color-1',
                hidden: isProd,
              },
              component: () => import('@/pages/test/index.vue'),
            },
            {
              path: 'lab',
              name: 'Lab',
              meta: {
                title: {
                  'zh-CN': '实验室',
                  'zh-TW': '實驗室',
                  'en-US': 'Lab',
                },
                icon: 'extension',
                position: 'bottom',
              },
              component: () => import('@/pages/lab/index.vue'),
            },
          ]
        : []),
      {
        path: 'parse',
        name: 'Parse',
        meta: {
          title: {
            'zh-CN': '解析',
            'zh-TW': '解析',
            'en-US': 'Parse',
          },
          icon: 'view-in-ar',
        },
        component: () => import('@/pages/parse/index.vue'),
      },
      {
        path: 'setting',
        name: 'Setting',
        meta: {
          title: {
            'zh-CN': '设置',
            'zh-TW': '設置',
            'en-US': 'Setting',
          },
          // The mobile profile tab ("我的") — desktop keeps 设置.
          mobileTitle: {
            'zh-CN': '我的',
            'zh-TW': '我的',
            'en-US': 'Me',
          },
          icon: 'setting-1',
          position: 'bottom',
        },
        component: () => import('@/pages/setting/index.vue'),
      },
    ],
  },
  {
    path: '/player',
    name: 'Player',
    meta: {
      title: {
        'zh-CN': '播放',
        'zh-TW': '播放',
        'en-US': 'Play',
      },
      icon: 'play-circle-stroke',
      hidden: true,
    },
    component: () => import('@/pages/player/index.vue'),
  },
  ...(!isMobile
    ? [
        {
          path: '/browser',
          name: 'Browser',
          meta: {
            title: {
              'zh-CN': '浏览',
              'zh-TW': '瀏覽',
              'en-US': 'Browse',
            },
            icon: 'logo-chrome',
            hidden: true,
          },
          component: () => import('@/pages/browser/index.vue'),
        },
      ]
    : []),
];
