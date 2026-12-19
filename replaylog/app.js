import { Unzip, UnzipInflate } from './vendor/fflate.js';
import { filesFromDrop, filesFromInput } from './vendor/zipout.js';
import { makePro } from './vendor/pro.js';
import { makeNudge } from './vendor/nudge.js';
import { showMore } from './vendor/more.js';
import { LANG, makeT, $, el, saveTo, csvBlob, showPro, withPro, dropZone } from './vendor/appkit.js';
import { readPlays, mergePlays, stats, periodOf } from './src/spotify.js';

const VERSION = '1.0.0';
const pro = makePro({ sku: 'replaylog_pro', storeId: '9N33LXVRJFW0', key: 'replaylog-pro', live: false });
const T = withPro({
  en: {
    drop: 'Drop your Spotify data zip or the Streaming History files here', sub: 'Your top songs, artists and listening hours, for all time. Everything stays on this PC.',
    chooseFile: 'Choose files', chooseFolder: 'Choose a folder', hint: 'Request it at spotify.com › Account › Privacy settings › Download your data: tick “Extended streaming history” (all years) or “Account data” (last year). Spotify emails you a zip.',
    tag: 'Works with “Streaming_History_Audio_…json” (all time) and “StreamingHistory_music_…json” (last year).', reading: 'Reading… {n}', none: 'No listening history was found. Choose the zip from Spotify, or the Streaming_History files inside it.',
    err: 'Something went wrong: {m}', privacy: 'Privacy', back: '← Open another', period: 'Period', all: 'All time', music: 'Music', podcast: 'Podcasts', audiobook: 'Audiobooks',
    hours: 'hours listened', plays: 'plays', days: 'days with music', artistsN: 'artists', tracksN: 'songs', skipped: 'skipped',
    topArtists: 'Top artists', topTracks: 'Top songs', topAlbums: 'Top albums', byYear: 'Hours by year', byHour: 'When you listen (hour of day)', byWeekday: 'By day of the week',
    more: 'Show top 100', find: 'Look up a song or artist…', found: '{n} plays · {h} hours', save: 'Save', saveCsv: 'Top lists (.csv)', savePlays: 'Every play (.csv)', savePng: 'Summary picture (.png)', saved: 'Saved {f}.',
    freeNote: 'Free version: all-time top 10. Pro shows any year or month, top 100, albums and podcasts, and saves lists and a picture.', h: 'h',
    proTitle: 'Replaylog Pro', proBody: 'See any year or month, the top 100 songs, artists and albums, podcasts, look up any song, and save the lists or a summary picture.',
  },
  ja: {
    drop: 'Spotify のデータの zip か Streaming History のファイルをここにドラッグ', sub: 'よく聞いた曲・アーティスト・聞いた時間を、全期間で。すべてこの PC の中で動きます。',
    chooseFile: 'ファイルを選ぶ', chooseFolder: 'フォルダーを選ぶ', hint: 'spotify.com › アカウント › プライバシー設定 › データのダウンロード で、「拡張ストリーミング履歴」（全期間）か「アカウントデータ」（直近 1 年）を選んでリクエスト。zip がメールで届きます。',
    tag: '「Streaming_History_Audio_…json」（全期間）と「StreamingHistory_music_…json」（直近 1 年）に対応しています。', reading: '読み込み中… {n}', none: '再生履歴が見つかりませんでした。Spotify から届いた zip か、その中の Streaming_History のファイルを選んでください。',
    err: '問題が起きました：{m}', privacy: 'プライバシー', back: '← 別のファイルを開く', period: '期間', all: '全期間', music: '音楽', podcast: 'ポッドキャスト', audiobook: 'オーディオブック',
    hours: '時間 聞いた', plays: '回 再生', days: '日 聞いた', artistsN: 'アーティスト', tracksN: '曲', skipped: '回 スキップ',
    topArtists: 'よく聞いたアーティスト', topTracks: 'よく聞いた曲', topAlbums: 'よく聞いたアルバム', byYear: '年ごとの時間', byHour: '聞く時間帯', byWeekday: '曜日ごと',
    more: '上位 100 を表示', find: '曲名・アーティストを調べる…', found: '{n} 回 · {h} 時間', save: '保存', saveCsv: '上位の一覧（.csv）', savePlays: 'すべての再生（.csv）', savePng: 'まとめの画像（.png）', saved: '{f} を保存しました。',
    freeNote: '無料版では全期間の上位 10 を表示します。Pro では年・月ごと、上位 100、アルバムとポッドキャスト、一覧と画像の保存ができます。', h: '時間',
    proTitle: 'Replaylog Pro', proBody: '年・月ごとの集計、上位 100 の曲・アーティスト・アルバム、ポッドキャスト、曲ごとの再生回数、一覧やまとめの画像の保存ができます。',
  },
}, 'Replaylog');
const t = makeT(T);
const nudge = makeNudge({ app: 'Replaylog', storeId: '9N33LXVRJFW0', key: 'replaylog', lang: LANG, where: () => pro.where(), listed: false });
$('ver').textContent = 'v' + VERSION;
const isPro = () => !pro.live() || pro.has();
const show = (id) => { $('start').hidden = id !== 'start'; $('busy').hidden = id !== 'busy'; $('viewer').hidden = id !== 'viewer'; $('backBtn').hidden = id !== 'viewer'; if (id === 'viewer') $('main').hidden = true; else $('main').hidden = false; };
const busy = (m) => { show('busy'); $('busyText').textContent = m; };
const alertBox = (m) => { $('msg').textContent = m || ''; $('msg').hidden = !m; };
const toast = (m) => { const d = el('div', { class: 'toast', role: 'status' }, m); document.body.append(d); setTimeout(() => d.remove(), 5000); };
const nf = new Intl.NumberFormat(LANG === 'ja' ? 'ja-JP' : undefined, { maximumFractionDigits: 0 });
const fmtM = new Intl.DateTimeFormat(LANG === 'ja' ? 'ja-JP' : undefined, { year: 'numeric', month: 'long' });
const WD = [...Array(7)].map((_, i) => new Intl.DateTimeFormat(LANG === 'ja' ? 'ja-JP' : undefined, { weekday: 'short' }).format(new Date(2023, 0, 1 + i)));

let plays = [], period = 'all', kind = 'music', topN = 10;
const WANT = (n) => /(Streaming_?History|StreamingHistory)[^/]*\.json$/i.test(n);

async function open(list) {
  alertBox(''); if (!list.length) return;
  const lists = []; let n = 0;
  const take = (text) => { try { const p = readPlays(JSON.parse(text)); if (p.length) lists.push(p); } catch (e) {} busy(t('reading', { n: ++n })); };
  try {
    for (const { file, path } of list) {
      if (/\.zip$/i.test(path)) {
        const uz = new Unzip(); uz.register(UnzipInflate); const done = [];
        uz.onfile = (f) => { if (!WANT(f.name)) return; const parts = []; f.ondata = (e, d, fin) => { if (e) throw e; parts.push(d); if (fin) done.push(new Blob(parts)); }; f.start(); };
        const r = file.stream().getReader();
        for (;;) { const { value, done: end } = await r.read(); uz.push(value || new Uint8Array(0), !!end); while (done.length) take(await done.shift().text()); if (end) break; }
      } else if (/\.json$/i.test(path)) take(await file.text());
    }
  } catch (e) { show('start'); alertBox(t('err', { m: e.message || String(e) })); return; }
  plays = mergePlays(lists);
  if (!plays.length) { show('start'); alertBox(t('none')); return; }
  period = 'all'; kind = 'music'; topN = 10;
  render(); show('viewer'); nudge.success();
}

function bars(data, label, fmtV) {
  const max = Math.max(1, ...data.map((d) => d[1]));
  const w = 640, h = 180, bw = w / data.length;
  const svg = `<svg viewBox="0 0 ${w} ${h + 22}" width="100%" role="img" aria-label="${label}">${data.map(([k, v], i) => { const bh = (v / max) * h; return `<rect x="${i * bw + 2}" y="${h - bh}" width="${Math.max(1, bw - 4)}" height="${bh}" rx="3" fill="var(--accent)"><title>${k}: ${fmtV(v)}</title></rect>${data.length <= 24 || i % 2 === 0 ? `<text x="${i * bw + bw / 2}" y="${h + 15}" font-size="11" text-anchor="middle" fill="var(--muted)">${k}</text>` : ''}`; }).join('')}</svg>`;
  const box = el('div', { class: 'rl-chart' }); box.innerHTML = svg; return box;
}

function list(title, rows, unit) {
  return el('div', { class: 'rl-card' }, el('h3', {}, title), el('ol', { class: 'rl-list' }, ...rows.map((r, k) => el('li', {}, el('span', { class: 'n' }, `${k + 1}. ${r.name}`), el('span', { class: 'v' }, unit === 'h' ? `${(r.ms / 3600000).toFixed(1)} ${t('h')}` : `${nf.format(r.plays)}`), el('i', { style: `width:${unit === 'h' ? (r.ms / rows[0].ms) * 100 : (r.plays / Math.max(1, rows[0].plays)) * 100}%` })))));
}

function render() {
  if (!document.getElementById('rlCss')) document.head.append(el('style', { id: 'rlCss' }, `#viewer{max-width:1180px;margin:0 auto;padding:18px 16px 40px}.rl-top{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px}.rl-top .sep{flex:1}
  .rl-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:14px}.rl-card{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:14px 16px;box-shadow:var(--shadow)}.rl-card h3{margin:0 0 8px;font-size:15px}
  .rl-list{margin:0;padding:0;list-style:none}.rl-chart svg{max-height:220px}.rl-list li{position:relative;display:flex;gap:8px;padding:3px 0;font-size:14px}.rl-list .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;z-index:1}.rl-list .v{color:var(--muted);font-variant-numeric:tabular-nums;z-index:1}.rl-list i{position:absolute;left:0;top:3px;bottom:3px;background:var(--accent-soft);border-radius:4px}
  .rl-find{width:100%;padding:8px 10px;border:1px solid var(--line);border-radius:9px;font:inherit;background:var(--bg);color:var(--ink)}`));
  const s = stats(plays, period, kind, topN);
  const periods = [...new Set(plays.map((p) => periodOf(p.t)))].sort().reverse(), years = [...new Set(periods.map((p) => p.slice(0, 4)))];
  const lock = (fn) => () => { if (!isPro()) { showPro(pro, t, () => { render(); fn(); }); return; } fn(); };
  const pSel = el('select', { onchange: () => { if (!isPro() && pSel.value !== 'all') { pSel.value = 'all'; showPro(pro, t, () => { period = pSel.value; render(); }); return; } period = pSel.value; render(); } }, el('option', { value: 'all' }, t('all')), ...years.map((y) => el('option', { value: y }, y)), ...periods.map((p) => el('option', { value: p }, fmtM.format(new Date(+p.slice(0, 4), +p.slice(5) - 1, 1)))));
  pSel.value = period;
  const kinds = [...new Set(plays.map((p) => p.kind))];
  const kSel = el('select', { onchange: () => { if (!isPro() && kSel.value !== 'music') { kSel.value = 'music'; showPro(pro, t, () => {}); return; } kind = kSel.value; render(); } }, ...kinds.map((k) => el('option', { value: k }, t(k))));
  kSel.value = kind; kSel.hidden = kinds.length < 2;
  const badge = () => (isPro() ? '' : el('span', { class: 'badge' }, 'Pro'));
  const find = el('input', { class: 'rl-find', type: 'search', placeholder: t('find') }), found = el('div', { class: 'small', style: 'margin-top:6px;color:var(--muted)' });
  find.oninput = lock(() => { const q = find.value.trim().toLowerCase(); if (!q) { found.textContent = ''; return; } const ps = plays.filter((p) => p.kind === kind && (period === 'all' || periodOf(p.t).startsWith(period)) && (p.track + ' ' + p.artist).toLowerCase().includes(q)); found.textContent = t('found', { n: nf.format(ps.filter((p) => p.ms >= 30000).length), h: (ps.reduce((a, p) => a + p.ms, 0) / 3600000).toFixed(1) }); });
  const yearData = s.byYear.map(([y, ms]) => [String(y), ms / 3600000]);
  $('viewer').replaceChildren(...[
    el('div', { class: 'rl-top' }, el('label', {}, t('period') + ' ', pSel, ' ', badge()), kSel, el('span', { class: 'sep' }),
      el('button', { class: 'btn', onclick: lock(() => { topN = topN === 10 ? 100 : 10; render(); }) }, t('more'), ' ', badge()),
      el('button', { class: 'btn', onclick: lock(saveCsv) }, t('saveCsv'), ' ', badge()), el('button', { class: 'btn', onclick: lock(savePlays) }, t('savePlays'), ' ', badge()), el('button', { class: 'btn', onclick: lock(savePng) }, t('savePng'), ' ', badge())),
    el('ul', { class: 'stats' }, ...[[nf.format(s.hours), t('hours')], [nf.format(s.played), t('plays')], [nf.format(s.days), t('days')], [nf.format(s.artistsN), t('artistsN')], [nf.format(s.tracksN), t('tracksN')], [nf.format(s.skipped), t('skipped')]].map(([v, k]) => el('li', {}, el('b', {}, v), el('span', {}, k)))),
    isPro() ? null : el('p', { class: 'note' }, t('freeNote')),
    el('div', { class: 'rl-grid' }, list(t('topArtists'), s.artists, 'h'), list(t('topTracks'), s.tracks, 'p'), isPro() && s.albums.length ? list(t('topAlbums'), s.albums, 'h') : null,
      el('div', { class: 'rl-card' }, el('h3', {}, t('byYear')), bars(yearData, t('byYear'), (v) => v.toFixed(0) + ' ' + t('h'))),
      el('div', { class: 'rl-card' }, el('h3', {}, t('byHour')), bars(s.byHour.map((ms, h) => [String(h), ms / 3600000]), t('byHour'), (v) => v.toFixed(1) + ' ' + t('h'))),
      el('div', { class: 'rl-card' }, el('h3', {}, t('byWeekday')), bars(s.byWeekday.map((ms, d) => [WD[d], ms / 3600000]), t('byWeekday'), (v) => v.toFixed(1) + ' ' + t('h'))),
      el('div', { class: 'rl-card' }, el('h3', {}, t('find').replace('…', '')), find, found, ' ', badge()))].filter(Boolean));
}

async function saveCsv() {
  const s = stats(plays, period, kind, 100);
  const rows = [['list', 'rank', 'name', 'hours', 'plays']];
  for (const [k, l] of [['artists', s.artists], ['songs', s.tracks], ['albums', s.albums]]) l.forEach((r, i) => rows.push([k, i + 1, r.name, (r.ms / 3600000).toFixed(2), r.plays]));
  toast(t('saved', { f: await saveTo(null, `Replaylog top ${period}.csv`, csvBlob(rows), new Set()) })); nudge.success();
}
async function savePlays() {
  const rows = [['date', 'time', 'song', 'artist', 'album', 'seconds', 'skipped', 'kind']];
  for (const p of plays) if (period === 'all' || periodOf(p.t).startsWith(period)) rows.push([p.t.toLocaleDateString('sv-SE'), p.t.toTimeString().slice(0, 5), p.track, p.artist, p.album, Math.round(p.ms / 1000), p.skipped ? 'yes' : '', p.kind]);
  toast(t('saved', { f: await saveTo(null, `Replaylog plays ${period}.csv`, csvBlob(rows), new Set()) })); nudge.success();
}
async function savePng() {
  const s = stats(plays, period, kind, 10);
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1350; const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 1080, 1350); grd.addColorStop(0, '#0f766e'); grd.addColorStop(1, '#1db954'); g.fillStyle = grd; g.fillRect(0, 0, 1080, 1350);
  g.fillStyle = '#fff'; g.font = '700 64px Segoe UI, sans-serif'; g.fillText(period === 'all' ? t('all') : period, 70, 130);
  g.font = '600 40px Segoe UI, sans-serif'; g.fillText(`${nf.format(s.hours)} ${t('hours')} · ${nf.format(s.played)} ${t('plays')}`, 70, 200);
  const col = (title, rows, x) => { g.font = '700 38px Segoe UI, sans-serif'; g.fillText(title, x, 300); g.font = '32px Segoe UI, sans-serif'; rows.slice(0, 10).forEach((r, i) => { let n = `${i + 1}. ${r.name.split(' — ')[0]}`; while (g.measureText(n).width > 440 && n.length > 4) n = n.slice(0, -2) + '…'; g.fillText(n, x, 360 + i * 82); }); };
  col(t('topArtists'), s.artists, 70); col(t('topTracks'), s.tracks, 560);
  g.font = '26px Segoe UI, sans-serif'; g.globalAlpha = 0.8; g.fillText('Replaylog', 70, 1300);
  const blob = await new Promise((r) => c.toBlob(r, 'image/png'));
  toast(t('saved', { f: await saveTo(null, `Replaylog ${period}.png`, blob, new Set()) })); nudge.success();
}

$('fileBtn').onclick = () => $('fileIn').click();
$('dirBtn').onclick = () => $('dirIn').click();
for (const i of ['fileIn', 'dirIn']) $(i).onchange = (e) => { open(filesFromInput(e.target.files)); e.target.value = ''; };
$('backBtn').onclick = () => { plays = []; $('viewer').replaceChildren(); show('start'); };
dropZone(open, filesFromDrop);
Promise.resolve(pro.init()).catch(() => {}).finally(() => nudge.webNote());
showMore({ from: 'replaylog', lang: LANG, where: () => pro.where() });
window.__replaylog = { open, pro, get plays() { return plays; } };
show('start');
