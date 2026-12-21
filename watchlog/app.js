import { inflateSync } from './vendor/fflate.js';
import { el, saveTo, csvBlob } from './vendor/appkit.js';
import { startApp, VIEW_CSS, bars, ranked, menuAt } from './vendor/appshell.js';
import { fileSet } from './src/lazyzip.js';
import { readJson, readHtml, finish, stats, periodOf, estMinutes } from './src/ytwatch.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop your Google Takeout zip or watch-history file here', sub: 'Your top channels and videos, and how much YouTube you watched, by year, month and hour. Everything stays on this PC.',
    chooseFile: 'Choose files', hint: 'At takeout.google.com: deselect all, tick “YouTube and YouTube Music”, under “All YouTube data included” keep only “history”. JSON is best (Multiple formats › History › JSON); HTML works too.',
    tag: 'Takeout lists each video you opened, not how long you watched, so hours are an estimate: the time until the next video, at most 15 minutes.',
    none: 'No watch history was found. Choose the Takeout zip, or watch-history.json / watch-history.html from it.',
    period: 'Period', all: 'All time', kind: 'Show', both: 'YouTube and Music', yt: 'YouTube only', music: 'YouTube Music only',
    videos: 'videos opened', hours: 'hours (estimate)', days: 'days with YouTube', channelsN: 'channels', uniqueN: 'different videos', searchesN: 'searches', removed: 'removed or private videos',
    topChannels: 'Top channels', topVideos: 'Most watched videos', topSearches: 'Most searched', byYear: 'Videos by year', byMonth: 'Videos by month', byHour: 'When you watch (hour of day)', byWeekday: 'By day of the week',
    more: 'Show top 100', times: '{n}×', freeNote: 'Free version: all-time top 10 channels and the yearly totals. The full version shows any year or month, the top 100, most watched videos, your searches, and saves tables and a picture.',
    saveTop: 'Top lists (.csv)', saveTopSub: 'Channels, videos and searches of the period', saveAll: 'Every video (.csv)', saveAllSub: 'Date, title, channel, link', savePng: 'Summary picture (.png)', savePngSub: 'For sharing',
    proTitle: 'Watchlog full version', proBody: 'See any year or month, the top 100 channels, your most watched videos and your searches, and save the lists, every video or a summary picture.',
  },
  ja: {
    drop: 'Google Takeout の zip か watch-history のファイルをここにドラッグ', sub: 'よく見たチャンネルと動画、YouTube を見た量を、年・月・時間帯ごとに。すべてこの PC の中で動きます。',
    chooseFile: 'ファイルを選ぶ', hint: 'takeout.google.com で：「選択をすべて解除」→「YouTube と YouTube Music」だけを選び、「すべての YouTube データ」で「履歴」だけを残します。形式は JSON がおすすめ（複数の形式 › 履歴 › JSON）。HTML でも読めます。',
    tag: 'Takeout に残るのは開いた動画だけで、見た長さは入っていません。そのため時間は目安です（次の動画までの時間。最大 15 分）。',
    none: '視聴履歴が見つかりませんでした。Takeout の zip か、その中の watch-history.json / watch-history.html を選んでください。',
    period: '期間', all: '全期間', kind: '表示', both: 'YouTube と Music', yt: 'YouTube だけ', music: 'YouTube Music だけ',
    videos: '本 開いた', hours: '時間（目安）', days: '日 YouTube を見た', channelsN: 'チャンネル', uniqueN: '種類の動画', searchesN: '回 検索', removed: '本 削除・非公開の動画',
    topChannels: 'よく見たチャンネル', topVideos: 'よく見た動画', topSearches: 'よく検索した言葉', byYear: '年ごとの本数', byMonth: '月ごとの本数', byHour: '見る時間帯', byWeekday: '曜日ごと',
    more: '上位 100 を表示', times: '{n} 回', freeNote: '無料版では全期間の上位 10 チャンネルと年ごとの合計を表示します。完全版では年・月ごと、上位 100、よく見た動画、検索履歴、表と画像の保存が使えます。',
    saveTop: '上位の一覧（.csv）', saveTopSub: '期間のチャンネル・動画・検索', saveAll: 'すべての動画（.csv）', saveAllSub: '日付・タイトル・チャンネル・リンク', savePng: 'まとめの画像（.png）', savePngSub: '共有用',
    proTitle: 'Watchlog 完全版', proBody: '年・月ごとの集計、上位 100 チャンネル、よく見た動画、検索履歴、一覧・すべての動画・まとめの画像の保存ができます。',
  },
};

let D = null; const S = { period: 'all', kind: 'both', topN: 10 };
const app = startApp({ key: 'watchlog', name: 'Watchlog', sku: 'watchlog_full', storeId: '', version: VERSION, live: false, T,
  async open(list) {
    const fs = await fileSet(list, inflateSync);
    const d = { watches: [], searches: [] };
    for (const [p, f] of fs) {
      const n = p.split('/').pop().toLowerCase();
      if (!/^(watch|search)-history\.(json|html)$/.test(n) && !(fs.size === 1 && /\.(json|html)$/.test(n))) continue;
      const text = new TextDecoder().decode(await f.read());
      if (n.endsWith('.json')) { try { readJson(JSON.parse(text), d); } catch (e) {} } else readHtml(text, d);
    }
    finish(d);
    if (!d.watches.length) return false;
    D = d; Object.assign(S, { period: 'all', kind: 'both', topN: 10 }); render(); return true;
  },
  close() { D = null; },
});
const { t, lock, badge, toast, nudge, full } = app;
const nf = new Intl.NumberFormat(app.LANG === 'ja' ? 'ja-JP' : undefined, { maximumFractionDigits: 0 });
const fmtM = new Intl.DateTimeFormat(app.LANG === 'ja' ? 'ja-JP' : undefined, { year: 'numeric', month: 'long' });
const WD = [...Array(7)].map((_, i) => new Intl.DateTimeFormat(app.LANG === 'ja' ? 'ja-JP' : undefined, { weekday: 'short' }).format(new Date(2023, 0, 1 + i)));

function render() {
  if (!document.getElementById('axCss')) document.head.append(el('style', { id: 'axCss' }, VIEW_CSS));
  if (!full()) Object.assign(S, { period: 'all', topN: 10 });
  const s = stats(D, S.period, S.topN, S.kind);
  const periods = [...new Set(D.watches.map((w) => periodOf(w.ts)))].sort().reverse(), years = [...new Set(periods.map((p) => p.slice(0, 4)))];
  const pSel = el('select', { class: 'ax-in', onchange: () => { const v = pSel.value; if (v !== 'all' && !full()) { pSel.value = 'all'; lock(() => { S.period = v; render(); })(); return; } S.period = v; render(); } },
    el('option', { value: 'all' }, t('all')), ...years.map((y) => el('option', { value: y }, y)), ...periods.map((p) => el('option', { value: p }, fmtM.format(new Date(+p.slice(0, 4), +p.slice(5) - 1, 1)))));
  pSel.value = S.period;
  const hasMusic = D.watches.some((w) => w.music);
  const kSel = el('select', { class: 'ax-in', onchange: () => { S.kind = kSel.value; render(); } }, el('option', { value: 'both' }, t('both')), el('option', { value: 'yt' }, t('yt')), el('option', { value: 'music' }, t('music')));
  kSel.value = S.kind; kSel.hidden = !hasMusic;
  const saveBtn = el('button', { class: 'btn', onclick: (e) => menuAt(e.currentTarget, [[t('saveTop'), t('saveTopSub'), lock(saveTop)], [t('saveAll'), t('saveAllSub'), lock(saveAll)], [t('savePng'), t('savePngSub'), lock(savePng)]]) }, t('save') + ' ▾', ' ', badge());
  const yt = (id) => el('a', { href: 'https://www.youtube.com/watch?v=' + id, target: '_blank', rel: 'noopener', style: 'z-index:1' }, '↗');
  const lockedCard = (title) => el('div', { class: 'ax-card' }, el('h3', {}, title, ' ', badge()), el('button', { class: 'btn', onclick: lock(render) }, t('proBuy')));
  document.getElementById('viewer').replaceChildren(...[
    el('div', { class: 'ax-top' }, el('label', {}, t('period') + ' ', pSel, ' ', badge()), hasMusic ? el('label', {}, t('kind') + ' ', kSel) : null, el('span', { class: 'sep' }),
      el('button', { class: 'btn', onclick: lock(() => { S.topN = S.topN === 10 ? 100 : 10; render(); }) }, t('more'), ' ', badge()), saveBtn),
    el('ul', { class: 'stats' }, ...[[nf.format(s.count), t('videos')], [nf.format(s.hours), t('hours')], [nf.format(s.days), t('days')], [nf.format(s.channelsN), t('channelsN')], [nf.format(s.videosN), t('uniqueN')], [nf.format(s.searchesN), t('searchesN')]].map(([v, k]) => el('li', {}, el('b', {}, v), el('span', {}, k)))),
    full() ? null : el('p', { class: 'note' }, t('freeNote')),
    el('div', { class: 'ax-grid' },
      ranked(t('topChannels'), s.channels.map((c) => ({ name: c.name, v: c.n })), (v) => t('times', { n: nf.format(v) })),
      full() ? el('div', { class: 'ax-card' }, el('h3', {}, t('topVideos')), el('ol', { class: 'ax-list' }, ...s.videos.map((v, k) => el('li', {}, el('span', { class: 'n', title: v.channel }, `${k + 1}. ${v.name}`), el('span', { class: 'v' }, t('times', { n: v.n })), yt(v.id))))) : lockedCard(t('topVideos')),
      el('div', { class: 'ax-card' }, el('h3', {}, t('byYear')), bars(s.byYear.map(([y, n]) => [String(y), n]), t('byYear'), (v) => nf.format(v))),
      full() && S.period.length === 4 || full() && S.period === 'all' ? el('div', { class: 'ax-card' }, el('h3', {}, t('byMonth')), bars(s.byMonth.map(([m, n]) => [m.slice(2), n]), t('byMonth'), (v) => nf.format(v))) : null,
      el('div', { class: 'ax-card' }, el('h3', {}, t('byHour')), bars(s.byHour.map((n, h) => [String(h), n]), t('byHour'), (v) => nf.format(v))),
      el('div', { class: 'ax-card' }, el('h3', {}, t('byWeekday')), bars(s.byWeekday.map((n, d) => [WD[d], n]), t('byWeekday'), (v) => nf.format(v))),
      D.searches.length ? (full() ? ranked(t('topSearches'), s.searches.map((x) => ({ name: x.name, v: x.n })), (v) => t('times', { n: v })) : lockedCard(t('topSearches'))) : null),
  ].filter(Boolean));
}

async function save(name, blob) { const f = await saveTo(null, name, blob, new Set()); toast(t('saved', { f })); nudge.success(); }
function saveTop() {
  const s = stats(D, S.period, 100, S.kind); const rows = [['list', 'rank', 'name', 'count', 'extra']];
  s.channels.forEach((c, i) => rows.push(['channel', i + 1, c.name, c.n, (c.min / 60).toFixed(1) + ' h']));
  s.videos.forEach((v, i) => rows.push(['video', i + 1, v.name, v.n, 'https://www.youtube.com/watch?v=' + v.id]));
  s.searches.forEach((x, i) => rows.push(['search', i + 1, x.name, x.n, '']));
  return save(`Watchlog top ${S.period}.csv`, csvBlob(rows));
}
function saveAll() {
  const est = estMinutes(D.watches); const p = (n) => String(n).padStart(2, '0');
  const rows = [['date', 'time', 'title', 'channel', 'link', 'music', 'estimated minutes']];
  D.watches.forEach((w, i) => { if (S.period !== 'all' && !periodOf(w.ts).startsWith(S.period)) return; rows.push([`${w.ts.getFullYear()}-${p(w.ts.getMonth() + 1)}-${p(w.ts.getDate())}`, `${p(w.ts.getHours())}:${p(w.ts.getMinutes())}`, w.title, w.channel, w.id ? 'https://www.youtube.com/watch?v=' + w.id : '', w.music ? 'yes' : '', est[i].toFixed(1)]); });
  return save(`Watchlog every video ${S.period}.csv`, csvBlob(rows));
}
async function savePng() {
  const s = stats(D, S.period, 10, S.kind);
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 1080, 1350); grd.addColorStop(0, '#7f1d1d'); grd.addColorStop(1, '#ef4444'); g.fillStyle = grd; g.fillRect(0, 0, 1080, 1350);
  g.fillStyle = '#fff'; g.font = '700 64px Segoe UI, sans-serif'; g.fillText(S.period === 'all' ? t('all') : S.period, 70, 130);
  g.font = '600 40px Segoe UI, sans-serif'; g.fillText(`${nf.format(s.count)} ${t('videos')} · ${nf.format(s.hours)} ${t('hours')}`, 70, 200);
  g.font = '700 40px Segoe UI, sans-serif'; g.fillText(t('topChannels'), 70, 310);
  g.font = '34px Segoe UI, sans-serif'; s.channels.forEach((ch, i) => { let n = `${i + 1}. ${ch.name}`; while (g.measureText(n).width > 760 && n.length > 4) n = n.slice(0, -2) + '…'; g.fillText(n, 70, 380 + i * 84); g.fillText(t('times', { n: ch.n }), 870, 380 + i * 84); });
  g.font = '26px Segoe UI, sans-serif'; g.globalAlpha = 0.8; g.fillText('Watchlog', 70, 1300);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  return save(`Watchlog ${S.period}.png`, blob);
}
