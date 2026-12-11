import { createServer } from 'node:http';

/**
 * Minimal Apple-CMS-JSON (T1) mock for on-device E2E acceptance.
 * Serves the exact shapes the T1_JSON adapter expects:
 *   ?ac=class                     -> { class: [...] }
 *   ?ac=videolist&t=<tid>&pg=<pg> -> { list: [...] }   (category)
 *   ?ac=videolist&wd=<wd>         -> { list: [...] }   (search)
 *   ?ac=detail&ids=<ids>          -> { list: [...] }   (detail/play)
 *
 * The emulator reaches the host loopback as 10.0.2.2, so register the
 * site as http://10.0.2.2:19977/api.php/provide/vod (type T1_JSON=1).
 */
const PORT = Number(process.env.MOCK_CMS_PORT || 19977);

const CLASS_LIST = [
  { type_id: 1, type_name: '电影' },
  { type_id: 2, type_name: '剧集' },
  { type_id: 3, type_name: '动漫' },
  { type_id: 4, type_name: '综艺' },
  { type_id: 5, type_name: '短剧' },
  // Not matched by the home feed's section keywords — proves the channel bar
  // keeps the site's own class list verbatim.
  { type_id: 6, type_name: '伦理片' },
];

const VODS = {
  1: {
    vod_id: 1,
    vod_name: 'MOCK Big Buck Bunny',
    type_id: 1,
    vod_pic: '',
    vod_time: '2026-12-10 12:00:00',
    vod_remarks: '1080P',
    vod_content: 'Mock E2E movie',
    vod_play_from: 'mock',
    vod_play_url: [
      '第01集$https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
      '第02集$https://www.w3schools.com/html/mov_bbb.mp4',
    ].join('#'),
  },
  2: {
    vod_id: 2,
    vod_name: 'MOCK Series Alpha',
    type_id: 2,
    vod_pic: '',
    vod_time: '2026-12-09 20:00:00',
    vod_remarks: '更新至第2集',
    vod_content: 'Mock E2E series',
    vod_play_from: 'mock',
    vod_play_url: ['第01集$https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8'].join('#'),
  },
};

// Generated filler so home-feed layouts (hero + hot row + guess grid + one
// section per class) have enough cards to render meaningfully in E2E.
const CLASS_NAMES = { 1: '电影', 2: '剧集', 3: '动漫', 4: '综艺', 5: '短剧', 6: '伦理片' };
for (let id = 3; id <= 30; id += 1) {
  const typeId = (id % 6) + 1;
  VODS[id] = {
    vod_id: id,
    vod_name: `MOCK ${CLASS_NAMES[typeId]} #${String(id).padStart(2, '0')}`,
    type_id: typeId,
    vod_pic: `https://picsum.photos/seed/mockcms${id}/300/420`,
    vod_time: `2026-12-${String((id % 28) + 1).padStart(2, '0')} 12:00:00`,
    vod_remarks: id % 3 === 0 ? '更新至第12集' : '1080P',
    vod_content: `Mock E2E ${CLASS_NAMES[typeId]} filler ${id}`,
    vod_play_from: 'mock',
    vod_play_url: [`第01集$https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8`].join('#'),
  };
}

createServer((req, res) => {
  const url = new URL(req.url, `http://localhost:${PORT}`);
  const ac = url.searchParams.get('ac');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');

  if (ac === 'class') {
    res.end(JSON.stringify({ code: 1, msg: 'ok', class: CLASS_LIST }));
    return;
  }

  if (ac === 'videolist') {
    const ids = url.searchParams.get('ids');
    const wd = url.searchParams.get('wd');
    const t = url.searchParams.get('t');
    let list = Object.values(VODS);
    if (ids) list = list.filter((v) => ids.split(',').includes(String(v.vod_id)));
    else if (wd) list = list.filter((v) => v.vod_name.toLowerCase().includes(wd.toLowerCase()));
    else if (t) list = list.filter((v) => String(v.type_id) === t);
    res.end(
      JSON.stringify({
        code: 1,
        msg: 'ok',
        page: 1,
        pagecount: 1,
        limit: '20',
        total: list.length,
        list,
      }),
    );
    return;
  }

  if (ac === 'detail') {
    const ids = (url.searchParams.get('ids') ?? '').split(',');
    const list = ids.map((id) => VODS[id]).filter(Boolean);
    res.end(JSON.stringify({ code: 1, msg: 'ok', page: 1, pagecount: 1, total: list.length, list }));
    return;
  }

  res.end(JSON.stringify({ code: 1, msg: 'ok', class: CLASS_LIST, list: Object.values(VODS) }));
}).listen(PORT, () => {
  console.log(`[mock-cms] listening on :${PORT} (emulator: http://10.0.2.2:${PORT}/api.php/provide/vod)`);
});
