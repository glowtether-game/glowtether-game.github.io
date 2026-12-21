import { Unzip, UnzipInflate } from './vendor/fflate.js';
import { ZipOut, pickOutputFolder } from './vendor/zipout.js';
import { el, saveTo, csvBlob } from './vendor/appkit.js';
import { startApp, VIEW_CSS, bars, menuAt } from './vendor/appshell.js';
import { collector, rawCollector, since, last12From, monthly, TYPES } from './src/health.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop your Apple Health export.zip or export.xml here', sub: 'Steps, sleep, heart rate, weight and workouts as charts. Everything stays on this PC.',
    chooseFile: 'Choose export.zip', hint: 'On your iPhone: Health app › your picture (top right) › Export All Health Data. Send export.zip to your PC (AirDrop, iCloud Drive, OneDrive or a cable).',
    tag: 'Large exports (several GB) are read piece by piece. Your health data never leaves this PC.', none: 'No health records were found. Choose export.zip from the Health app, or export.xml inside it.',
    readingN: 'Reading… {n} records', period: 'Period', last12: 'Last 12 months', allYears: 'All years',
    steps: 'Steps per day (monthly average)', sleep: 'Hours of sleep per night (monthly average)', rhr: 'Resting heart rate (monthly average)', hr: 'Heart rate (monthly average)', weight: 'Weight (monthly average)', workouts: 'Workouts',
    avgSteps: 'steps a day', avgSleep: 'hours of sleep', avgRhr: 'resting heart rate', lastWeight: 'last weight', nWorkouts: 'workouts', records: 'records read',
    wDate: 'Date', wType: 'Type', wMin: 'Minutes', wDist: 'Distance', wEnergy: 'Energy', wRoute: 'Route', more: 'Show all',
    freeNote: 'Free version: charts for the last 12 months. The full version shows every year and saves tables, workout routes (GPX) and a printable summary.',
    saveDaily: 'Daily summary (.csv)', saveDailySub: 'One row per day: steps, sleep, heart rate, weight', saveRaw: 'Every record of one kind (.csv)', saveRawSub: 'Reads the file again',
    saveGpx: 'Workout routes (.gpx, zip)', saveGpxSub: 'Named by date and type', savePrint: 'Printable summary (PDF)', savePrintSub: 'For your doctor: use “Save as PDF” in the print dialog',
    noRoutes: 'This export has no workout routes, or only export.xml was opened (routes are in the zip).', pickKind: 'Which kind?', kinds: { steps: 'Steps', distance: 'Walking + running distance', energy: 'Active energy', flights: 'Flights climbed', hr: 'Heart rate', rhr: 'Resting heart rate', spo2: 'Blood oxygen', weight: 'Weight', sleep: 'Sleep' },
    sumTitle: 'Health summary', sumRange: '{a} – {b}', exported: 'Exported from Apple Health on {d}',
    proTitle: 'Healthpeek full version', proBody: 'See every year, save a daily summary or every record of one kind for Excel, save your workout routes as GPX and print a summary for your doctor.',
  },
  ja: {
    drop: 'ヘルスケアの export.zip か export.xml をここにドラッグ', sub: '歩数・睡眠・心拍数・体重・ワークアウトをグラフで。すべてこの PC の中で動きます。',
    chooseFile: 'export.zip を選ぶ', hint: 'iPhone で：ヘルスケア › 右上の自分のアイコン › すべてのヘルスケアデータを書き出す。できた export.zip をパソコンに送ってください（iCloud Drive・OneDrive・ケーブルなど）。',
    tag: '数 GB の大きな書き出しも少しずつ読みます。健康のデータがこの PC の外に出ることはありません。', none: '記録が見つかりませんでした。ヘルスケアの export.zip か、その中の export.xml を選んでください。',
    readingN: '読み込み中… {n} 件', period: '期間', last12: '直近 12 か月', allYears: 'すべての年',
    steps: '1 日の歩数（月の平均）', sleep: '1 晩の睡眠時間（月の平均）', rhr: '安静時心拍数（月の平均）', hr: '心拍数（月の平均）', weight: '体重（月の平均）', workouts: 'ワークアウト',
    avgSteps: '歩／日', avgSleep: '時間の睡眠', avgRhr: '安静時心拍数', lastWeight: '最新の体重', nWorkouts: '回のワークアウト', records: '件の記録',
    wDate: '日付', wType: '種類', wMin: '分', wDist: '距離', wEnergy: 'エネルギー', wRoute: 'ルート', more: 'すべて表示',
    freeNote: '無料版では直近 12 か月のグラフを表示します。完全版ではすべての年の表示、表の保存、ワークアウトのルート（GPX）、印刷用のまとめが使えます。',
    saveDaily: '日ごとのまとめ（.csv）', saveDailySub: '1 日 1 行：歩数・睡眠・心拍数・体重', saveRaw: '1 種類のすべての記録（.csv）', saveRawSub: 'ファイルをもう一度読みます',
    saveGpx: 'ワークアウトのルート（.gpx・zip）', saveGpxSub: '日付と種類の名前で', savePrint: '印刷用のまとめ（PDF）', savePrintSub: '医師に見せる用：印刷画面で「PDF に保存」',
    noRoutes: 'この書き出しにはルートがないか、export.xml だけを開いています（ルートは zip に入っています）。', pickKind: 'どの種類？', kinds: { steps: '歩数', distance: '歩行＋走行の距離', energy: 'アクティブエネルギー', flights: '上った階数', hr: '心拍数', rhr: '安静時心拍数', spo2: '血中酸素', weight: '体重', sleep: '睡眠' },
    sumTitle: '健康のまとめ', sumRange: '{a} – {b}', exported: 'ヘルスケアから書き出した日：{d}',
    proTitle: 'Healthpeek 完全版', proBody: 'すべての年の表示、日ごとのまとめや 1 種類のすべての記録の Excel 用保存、ワークアウトのルートの GPX 保存、医師に見せるまとめの印刷ができます。',
  },
};

let R = null, src = null, isZip = false, period = 'last12', showAll = false;
async function stream(file, zip, onText) {
  const dec = new TextDecoder();
  if (!zip) { const r = file.stream().getReader(); for (;;) { const { value, done } = await r.read(); onText(dec.decode(value || new Uint8Array(0), { stream: !done })); if (done) break; } return true; }
  let found = false; const q = [];
  const uz = new Unzip(); uz.register(UnzipInflate);
  uz.onfile = (f) => { if (!/(^|\/)export\.xml$/i.test(f.name)) return; found = true; f.ondata = (e, d, fin) => { if (e) throw e; q.push([d, fin]); }; f.start(); };
  const r = file.stream().getReader();
  for (;;) { const { value, done } = await r.read(); uz.push(value || new Uint8Array(0), !!done); while (q.length) { const [d, fin] = q.shift(); onText(dec.decode(d, { stream: !fin })); } if (done) break; await new Promise((ok) => setTimeout(ok, 0)); }
  return found;
}

const app = startApp({ key: 'healthpeek', name: 'Healthpeek', sku: 'healthpeek_full', storeId: '', version: VERSION, live: false, T,
  async open(list) {
    const f = list.find((x) => /\.zip$/i.test(x.path)) || list.find((x) => /export\.xml$/i.test(x.path)) || list.find((x) => /\.xml$/i.test(x.path));
    if (!f) return false;
    const c = collector(); let n = 0, last = 0;
    const ok = await stream(f.file, /\.zip$/i.test(f.path), (s) => { c.feed(s); n += s.length; if (n - last > 4e6) { last = n; app.busy(t('reading') + ' ' + Math.round(n / 1e6) + ' MB'); } });
    const r = c.done();
    if (!ok || !r.records) return false;
    R = r; src = f.file; isZip = /\.zip$/i.test(f.path); period = app.full() ? 'all' : 'last12'; showAll = false;
    render(); return true;
  },
  close() { R = null; src = null; },
});
const { t, lock, badge, toast, nudge, full } = app;
const nf = new Intl.NumberFormat(app.LANG === 'ja' ? 'ja-JP' : undefined, { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat(app.LANG === 'ja' ? 'ja-JP' : undefined, { maximumFractionDigits: 1 });
const kindName = (k) => (T[app.LANG] || T.en).kinds[k] || k;

function render() {
  if (!document.getElementById('axCss')) document.head.append(el('style', { id: 'axCss' }, VIEW_CSS + `.hp-sum{display:none}@media print{.ax-top,.note,.hp-more{display:none!important}.hp-sum{display:block}.ax-card{break-inside:avoid;box-shadow:none}#viewer{max-width:none}}`));
  if (!full()) period = 'last12';
  const from = period === 'last12' ? last12From(R.daily) : period === 'all' ? '' : period + '-01-01';
  const to = period.length === 4 ? period + '-12-31' : '';
  const win = (rows) => (rows || []).filter((r) => (!from || r[0] >= from) && (!to || r[0] <= to));
  const d = {}; for (const k of Object.keys(R.daily)) d[k] = win(R.daily[k]);
  const years = [...new Set((R.daily.steps || []).map((r) => r[0].slice(0, 4)))].sort().reverse();
  const pSel = el('select', { class: 'ax-in', onchange: () => { const v = pSel.value; if (v !== 'last12' && !full()) { pSel.value = 'last12'; lock(() => { period = v; render(); })(); return; } period = v; render(); } },
    el('option', { value: 'last12' }, t('last12')), el('option', { value: 'all' }, t('allYears')), ...years.map((y) => el('option', { value: y }, y)));
  pSel.value = period;
  const avg = (rows) => (rows && rows.length ? rows.reduce((a, r) => a + r[1], 0) / rows.length : NaN);
  const ws = R.workouts.filter((w) => (!from || w.start.slice(0, 10) >= from) && (!to || w.start.slice(0, 10) <= to));
  const wUnit = R.units.weight || 'kg';
  const chart = (key, title, unit) => (d[key] && d[key].length ? el('div', { class: 'ax-card' }, el('h3', {}, title), bars(monthly(d[key]).map(([m, v]) => [m.slice(2), v]), title, (v) => nf1.format(v) + (unit ? ' ' + unit : ''))) : null);
  const saveBtn = el('button', { class: 'btn', onclick: (e) => menuAt(e.currentTarget, [[t('saveDaily'), t('saveDailySub'), lock(saveDaily)], [t('saveRaw'), t('saveRawSub'), lock(pickRaw)], [t('saveGpx'), t('saveGpxSub'), lock(saveGpx)], [t('savePrint'), t('savePrintSub'), lock(() => { showAll = true; render(); setTimeout(() => window.print(), 300); })]]) }, t('save') + ' ▾', ' ', badge());
  const dates = Object.values(d).flat().map((r) => r[0]).sort();
  const wRows = (showAll ? ws : ws.slice(-30)).slice().reverse();
  document.getElementById('viewer').replaceChildren(...[
    el('div', { class: 'hp-sum' }, el('h1', {}, t('sumTitle')), el('p', {}, dates.length ? t('sumRange', { a: dates[0], b: dates[dates.length - 1] }) : '', ' · ', R.exportDate ? t('exported', { d: R.exportDate.slice(0, 10) }) : '')),
    el('div', { class: 'ax-top' }, el('label', {}, t('period') + ' ', pSel, ' ', badge()), el('span', { class: 'sep' }), saveBtn),
    el('ul', { class: 'stats' }, ...[[nf.format(avg(d.steps)), t('avgSteps')], [nf1.format(avg(d.sleep)), t('avgSleep')], [nf.format(avg(d.rhr)), t('avgRhr')],
      [d.weight && d.weight.length ? nf1.format(d.weight[d.weight.length - 1][1]) + ' ' + wUnit : '—', t('lastWeight')], [nf.format(ws.length), t('nWorkouts')], [nf.format(R.records), t('records')]].filter(([v]) => v !== 'NaN').map(([v, k]) => el('li', {}, el('b', {}, v), el('span', {}, k)))),
    full() ? null : el('p', { class: 'note' }, t('freeNote')),
    el('div', { class: 'ax-grid' }, chart('steps', t('steps')), chart('sleep', t('sleep'), 'h'), chart('rhr', t('rhr'), 'bpm'), chart('hr', t('hr'), 'bpm'), chart('weight', t('weight'), wUnit)),
    ws.length ? el('div', { class: 'ax-card', style: 'margin-top:14px' }, el('h3', {}, `${t('workouts')} (${ws.length})`), el('div', { class: 'scroller' }, el('table', { class: 'grid' },
      el('tr', { class: 'h' }, ...[t('wDate'), t('wType'), t('wMin'), t('wDist'), t('wEnergy'), t('wRoute')].map((x) => el('td', {}, x))),
      ...wRows.map((w) => el('tr', {}, el('td', {}, w.start.slice(0, 16)), el('td', {}, w.type), el('td', { class: 'n' }, nf.format(w.minutes)), el('td', { class: 'n' }, w.distance != null ? nf1.format(w.distance) + ' ' + w.distanceUnit : ''), el('td', { class: 'n' }, w.energy != null ? nf.format(w.energy) + ' ' + w.energyUnit : ''), el('td', {}, w.route ? '✓' : ''))))),
      ws.length > 30 && !showAll ? el('div', { class: 'row hp-more', style: 'margin-top:8px' }, el('button', { class: 'btn', onclick: () => { showAll = true; render(); } }, t('more'))) : null) : null,
  ].filter(Boolean));
}

async function save(name, blob) { const f = await saveTo(null, name, blob, new Set()); toast(t('saved', { f })); nudge.success(); }
function saveDaily() {
  const keys = ['steps', 'distance', 'energy', 'flights', 'sleep', 'hr', 'rhr', 'spo2', 'weight'].filter((k) => R.daily[k] && R.daily[k].length);
  const by = new Map(); for (const k of keys) for (const r of R.daily[k]) { if (!by.has(r[0])) by.set(r[0], {}); by.get(r[0])[k] = r[1]; }
  const head = ['day', ...keys.map((k) => `${kindName(k)}${R.units[k] && k !== 'sleep' ? ' (' + R.units[k] + ')' : k === 'sleep' ? ' (h)' : ''}`)];
  const rows = [head, ...[...by].sort().map(([dd, v]) => [dd, ...keys.map((k) => (v[k] == null ? '' : Math.round(v[k] * 100) / 100))])];
  return save('Healthpeek daily summary.csv', csvBlob(rows));
}
function pickRaw() {
  const types = Object.entries(R.counts).sort((a, b) => b[1] - a[1]).slice(0, 40);
  const back = el('div', { class: 'modal-back', onclick: (e) => { if (e.target === back) back.remove(); } }, el('div', { class: 'modal' }, el('h2', {}, t('pickKind')),
    ...types.map(([ty, n]) => el('p', {}, el('button', { class: 'btn', onclick: () => { back.remove(); saveRaw(ty); } }, `${TYPES[ty] ? kindName(TYPES[ty]) : ty.replace(/^HK\w+?Identifier/, '')} (${nf.format(n)})`))), el('button', { class: 'btn ghost', onclick: () => back.remove() }, '×')));
  document.body.append(back);
}
async function saveRaw(type) {
  app.busy(t('reading')); const c = rawCollector(type);
  try { await stream(src, isZip, (s) => c.feed(s)); await save(`Healthpeek ${type.replace(/^HK\w+?Identifier/, '')}.csv`, csvBlob(c.done())); } catch (e) { toast(t('err', { m: e.message })); }
  app.show('viewer');
}
async function saveGpx() {
  const want = new Map(R.workouts.filter((w) => w.route).map((w) => [w.route.split('/').pop(), w]));
  if (!isZip || !want.size) { toast(t('noRoutes')); return; }
  let dir = null; try { dir = await pickOutputFolder(); } catch (e) { return; }
  app.busy(t('reading'));
  try {
    const out = new ZipOut('Healthpeek routes', dir); const q = []; const used = new Set();
    const uz = new Unzip(); uz.register(UnzipInflate);
    uz.onfile = (f) => { const b = f.name.split('/').pop(); if (!/\.gpx$/i.test(b) || !want.has(b)) return; const parts = []; f.ondata = (e, d, fin) => { if (e) throw e; parts.push(d); if (fin) q.push([b, parts]); }; f.start(); };
    const r = src.stream().getReader();
    for (;;) {
      const { value, done } = await r.read(); uz.push(value || new Uint8Array(0), !!done);
      while (q.length) { const [b, parts] = q.shift(); const w = want.get(b); const u = new Uint8Array(await new Blob(parts).arrayBuffer()); let n = `${w.start.slice(0, 16).replace(/[: ]/g, (c) => (c === ' ' ? ' ' : ''))} ${w.type}.gpx`; while (used.has(n)) n = n.replace(/\.gpx$/, '_.gpx'); used.add(n); const dt = new Date(w.start.slice(0, 10) + 'T' + w.start.slice(11, 19)); await out.add(n, u, isNaN(dt) ? undefined : dt); }
      if (done) break;
    }
    const names = await out.close(); if (names.length) { toast(t('saved', { f: names.join(', ') })); nudge.success(); } else toast(t('noRoutes'));
  } catch (e) { toast(t('err', { m: e.message })); }
  app.show('viewer');
}
