import { inflateSync } from './vendor/fflate.js';
import { el, saveTo, csvBlob } from './vendor/appkit.js';
import { startApp, VIEW_CSS, bars, ranked, menuAt } from './vendor/appshell.js';
import { fileSet } from './src/lazyzip.js';
import { readJson, readTxt, finish, summary, lastDays, watchMs, dayOf } from './src/tiktok.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop your TikTok data download here (zip or user_data json)', sub: 'Your watch history, likes, searches and hours watched. Everything stays on this PC.',
    chooseFile: 'Choose the download', hint: 'In TikTok: Profile › ☰ › Settings and privacy › Account › Download your data. Choose the format JSON (TXT works too), then download the file when it is ready.',
    tag: 'TikTok keeps the date and link of each video you watched, not its length, so hours are an estimate (the time until the next video, at most 3 minutes).',
    none: 'No TikTok history was found. Choose the zip or the user_data json file from “Download your data”.',
    period: 'Period', last30: 'Last 30 days', allTime: 'All time', videos: 'videos watched', hours: 'hours (estimate)', days: 'days with TikTok', likes: 'likes', searches: 'searches', comments: 'comments',
    perDay: 'Hours per day', perMonth: 'Hours per month', byHour: 'When you watch (hour of day)', byWeekday: 'By day of the week', rewatched: 'Watched more than once', topSearch: 'Most searched', dms: 'Messages', open: 'Open', times: '{n}×',
    freeNote: 'Free version: the totals and the last 30 days. The full version shows your whole history, months, messages, and saves tables.', h: 'h',
    saveWatch: 'Watch history (.csv)', saveWatchSub: 'Date, time, link, estimated seconds', saveDays: 'Hours per day (.csv)', saveDaysSub: 'For a chart in Excel', saveLikes: 'Likes, searches and comments (.csv)', saveLikesSub: 'Everything with a date',
    from: '{d} – {e}',
    proTitle: 'Scrolllog full version', proBody: 'See your whole history and every month, read your messages as chats, and save your watch history, hours per day, likes and searches as tables for Excel.',
  },
  ja: {
    drop: 'TikTok のデータのダウンロード（zip か user_data の json）をここにドラッグ', sub: '視聴履歴・いいね・検索・見た時間を。すべてこの PC の中で動きます。',
    chooseFile: 'ダウンロードしたファイルを選ぶ', hint: 'TikTok で：プロフィール › ☰ › 設定とプライバシー › アカウント › データをダウンロード。形式は JSON を選び（TXT でも読めます）、準備ができたらダウンロードしてください。',
    tag: 'TikTok が残すのは見た動画の日時とリンクだけで、動画の長さは入っていません。そのため時間は目安です（次の動画までの時間。最大 3 分）。',
    none: 'TikTok の履歴が見つかりませんでした。「データをダウンロード」でできた zip か user_data の json を選んでください。',
    period: '期間', last30: '直近 30 日', allTime: '全期間', videos: '本 見た', hours: '時間（目安）', days: '日 TikTok を使った', likes: 'いいね', searches: '回 検索', comments: '件 コメント',
    perDay: '日ごとの時間', perMonth: '月ごとの時間', byHour: '見る時間帯', byWeekday: '曜日ごと', rewatched: '2 回以上見た動画', topSearch: 'よく検索した言葉', dms: 'メッセージ', open: '開く', times: '{n} 回',
    freeNote: '無料版では合計と直近 30 日を表示します。完全版では全期間・月ごと・メッセージ・表の保存が使えます。', h: '時間',
    saveWatch: '視聴履歴（.csv）', saveWatchSub: '日付・時刻・リンク・目安の秒数', saveDays: '日ごとの時間（.csv）', saveDaysSub: 'Excel でグラフにできます', saveLikes: 'いいね・検索・コメント（.csv）', saveLikesSub: '日付つきのすべて',
    from: '{d} – {e}',
    proTitle: 'Scrolllog 完全版', proBody: '全期間と月ごとの集計、メッセージのトーク表示、視聴履歴・日ごとの時間・いいね・検索の表の保存ができます。',
  },
};

let D = null; let period = 'last30';
const app = startApp({ key: 'scrolllog', name: 'Scrolllog', sku: 'scrolllog_full', storeId: '', version: VERSION, live: false, T,
  async open(list) {
    const fs = await fileSet(list, inflateSync);
    const d = { watched: [], likes: [], searches: [], comments: [], dms: [], user: '' };
    for (const [p, f] of fs) {
      if (/\.json$/i.test(p)) { try { readJson(JSON.parse(new TextDecoder().decode(await f.read())), d); } catch (e) {} }
      else if (/\.txt$/i.test(p)) readTxt(p, new TextDecoder().decode(await f.read()), d);
    }
    finish(d);
    if (!d.watched.length && !d.likes.length && !d.searches.length) return false;
    D = d; period = app.full() ? 'all' : 'last30';
    document.getElementById('docname').textContent = d.user ? '@' + d.user : '';
    render(); return true;
  },
  close() { D = null; },
});
const { t, lock, badge, toast, nudge, full } = app;
const nf = new Intl.NumberFormat(app.LANG === 'ja' ? 'ja-JP' : undefined, { maximumFractionDigits: 1 });
const fmtD = new Intl.DateTimeFormat(app.LANG === 'ja' ? 'ja-JP' : undefined, { dateStyle: 'medium' });
const fmtDT = new Intl.DateTimeFormat(app.LANG === 'ja' ? 'ja-JP' : undefined, { dateStyle: 'medium', timeStyle: 'short' });
const WD = [...Array(7)].map((_, i) => new Intl.DateTimeFormat(app.LANG === 'ja' ? 'ja-JP' : undefined, { weekday: 'short' }).format(new Date(2023, 0, 1 + i)));

function render() {
  if (!document.getElementById('axCss')) document.head.append(el('style', { id: 'axCss' }, VIEW_CSS + '.sl-b{max-width:70%;padding:6px 10px;border-radius:12px;background:var(--hdr);margin:4px 0;white-space:pre-wrap}.sl-b.me{margin-left:auto;background:var(--accent-soft)}.sl-b small{display:block;color:var(--muted);font-size:11px}'));
  if (!full() && period !== 'last30') period = 'last30';
  const [from] = period === 'last30' ? lastDays(D, 30) : [null];
  const s = summary(D, from);
  const pSel = el('select', { class: 'ax-in', onchange: () => { const v = pSel.value; if (v !== 'last30' && !full()) { pSel.value = 'last30'; lock(() => { period = v; render(); })(); return; } period = v; render(); } },
    el('option', { value: 'last30' }, t('last30')), el('option', { value: 'all' }, t('allTime')));
  pSel.value = period;
  const saveBtn = el('button', { class: 'btn', onclick: (e) => menuAt(e.currentTarget, [[t('saveWatch'), t('saveWatchSub'), lock(saveWatch)], [t('saveDays'), t('saveDaysSub'), lock(saveDays)], [t('saveLikes'), t('saveLikesSub'), lock(saveLikes)]]) }, t('save') + ' ▾', ' ', badge());
  const range = s.first ? t('from', { d: fmtD.format(s.first), e: fmtD.format(s.last) }) : '';
  const dmBtn = D.dms.length ? el('button', { class: 'btn', onclick: lock(() => showDms(0)) }, `${t('dms')} (${D.dms.length})`, ' ', badge()) : null;
  document.getElementById('viewer').replaceChildren(...[
    el('div', { class: 'ax-top' }, el('label', {}, t('period') + ' ', pSel, ' ', badge()), el('span', { class: 'small', style: 'color:var(--muted)' }, range), el('span', { class: 'sep' }), dmBtn, saveBtn),
    el('ul', { class: 'stats' }, ...[[nf.format(s.videos), t('videos')], [nf.format(s.hours), t('hours')], [nf.format(s.days), t('days')], [nf.format(s.likes), t('likes')], [nf.format(s.searches), t('searches')], [nf.format(s.comments), t('comments')]].map(([v, k]) => el('li', {}, el('b', {}, v), el('span', {}, k)))),
    full() ? null : el('p', { class: 'note' }, t('freeNote')),
    el('div', { class: 'ax-grid' },
      period === 'last30' ? el('div', { class: 'ax-card' }, el('h3', {}, t('perDay')), bars(s.byDay.map(([k, ms]) => [k.slice(5), ms / 3600000]), t('perDay'), (v) => v.toFixed(1) + ' ' + t('h')))
        : el('div', { class: 'ax-card' }, el('h3', {}, t('perMonth')), bars(s.byMonth.map(([k, ms]) => [k.slice(2), ms / 3600000]), t('perMonth'), (v) => v.toFixed(1) + ' ' + t('h'))),
      el('div', { class: 'ax-card' }, el('h3', {}, t('byHour')), bars(s.byHour.map((ms, h) => [String(h), ms / 3600000]), t('byHour'), (v) => v.toFixed(1) + ' ' + t('h'))),
      el('div', { class: 'ax-card' }, el('h3', {}, t('byWeekday')), bars(s.byWeekday.map((ms, d) => [WD[d], ms / 3600000]), t('byWeekday'), (v) => v.toFixed(1) + ' ' + t('h'))),
      s.topSearches.length ? ranked(t('topSearch'), s.topSearches.slice(0, 15).map(([k, v]) => ({ name: k, v })), (v) => t('times', { n: v })) : null,
      s.rewatched.length ? el('div', { class: 'ax-card' }, el('h3', {}, t('rewatched')), el('ol', { class: 'ax-list' }, ...s.rewatched.slice(0, 15).map((r) => el('li', {}, el('span', { class: 'n' }, r.link.replace(/^https?:\/\/(www\.)?/, '')), el('span', { class: 'v' }, t('times', { n: r.n })), el('a', { href: r.link, target: '_blank', rel: 'noopener' }, t('open')))))) : null),
  ].filter(Boolean));
}

function showDms(i) {
  const c = D.dms[i]; const me = D.user;
  document.getElementById('viewer').replaceChildren(el('div', { class: 'ax-top' }, el('button', { class: 'btn', onclick: render }, '←'), ...D.dms.map((x, k) => el('button', { class: 'btn' + (k === i ? ' primary' : ''), onclick: () => showDms(k) }, x.name)), el('span', { class: 'sep' })),
    el('div', { class: 'ax-card', style: 'max-width:760px' }, ...c.messages.map((m) => el('div', { class: 'sl-b' + (m.from === me ? ' me' : '') }, el('small', {}, `${m.from} · ${fmtDT.format(m.ts)}`), m.text))));
}

const p2 = (n) => String(n).padStart(2, '0');
const local = (d) => `${dayOf(d)} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`;
async function save(name, rows) { const f = await saveTo(null, name, csvBlob(rows), new Set()); toast(t('saved', { f })); nudge.success(); }
const saveWatch = () => { const ms = watchMs(D.watched); return save('Scrolllog watch history.csv', [['date and time', 'link', 'estimated seconds'], ...D.watched.map((w, i) => [local(w.ts), w.link, Math.round(ms[i] / 1000)])]); };
const saveDays = () => save('Scrolllog hours per day.csv', [['day', 'videos', 'hours (estimate)'], ...(() => { const m = new Map(); const ms = watchMs(D.watched); D.watched.forEach((w, i) => { const k = dayOf(w.ts); const r = m.get(k) || [0, 0]; r[0]++; r[1] += ms[i]; m.set(k, r); }); return [...m].sort().map(([k, [n, x]]) => [k, n, (x / 3600000).toFixed(2)]); })()]);
const saveLikes = () => save('Scrolllog likes searches comments.csv', [['kind', 'date and time', 'text or link'], ...D.likes.map((x) => ['like', local(x.ts), x.link]), ...D.searches.map((x) => ['search', local(x.ts), x.term]), ...D.comments.map((x) => ['comment', local(x.ts), x.text])]);
