import { Unzip, UnzipInflate, gunzipSync } from './vendor/fflate.js';
import { startApp, VIEW_CSS } from './vendor/shell.js';
import { ZipOut, pickOutputFolder } from './vendor/zipout.js';
import { el, saveTo, safeName } from './vendor/appkit.js';
import { fitActivity, toGpx, toTcx, toCsvRows, yearTotals } from './src/fit.js';
import { gpxActivity, tcxActivity, stravaIndex } from './src/gpx.js';
import { toCsv } from './src/csv.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop .fit files, a Strava export zip or its folder here', sub: 'See every activity with its route, heart rate, pace and elevation, and turn FIT files into GPX. Everything stays on this PC.',
    chooseFile: 'Choose files', chooseFolder: 'Choose a folder',
    hint: 'FIT files: copy them from your Garmin (GARMIN\\Activity) or Wahoo, or export them from Garmin Connect. Strava: Settings › My Account › Download or delete your account › Request your archive.',
    tag: 'Reads .fit, .fit.gz, .gpx and .tcx, and the Strava bulk export with its activity names. The route is drawn on its own (no street map is loaded, so your places are never sent anywhere).',
    none: 'No activities were found. Choose .fit, .gpx or .tcx files, or the Strava export zip.', title: '{n} activities',
    find: 'Find…', allSports: 'All sports', dist: 'Distance', time: 'Time', moving: 'Moving time', pace: 'Pace', speed: 'Speed', ascent: 'Climb', avgHr: 'Avg heart rate', maxHr: 'Max heart rate', cal: 'Calories',
    elev: 'Elevation', hr: 'Heart rate', noRoute: 'This activity has no GPS positions (indoor or treadmill).', crcBad: 'The file’s check sum does not match; it may be damaged. Shown as far as it could be read.',
    save: 'Save this activity:', saveAll: 'Every activity', years: 'Year totals', count: 'Activities', unit: 'Units', saved: 'Saved {f}.', yearTitle: 'Totals by year',
    allGpx: 'Every activity as GPX (one zip)', allTcx: 'Every activity as TCX (one zip)', allCsv: 'Every activity as CSV (one zip)', working: 'Saving… {i} of {n}',
    proTitle: 'Fitpeek full version', proBody: 'Turn every activity into GPX, TCX or CSV at once (a whole Strava export or Garmin folder), and see your totals for every year and sport.',
  },
  ja: {
    drop: '.fit ファイル、Strava の書き出しの zip かフォルダーをここにドラッグ', sub: 'すべての運動を、ルート・心拍・ペース・高さと一緒に見られます。FIT を GPX に変換できます。すべてこの PC の中で動きます。',
    chooseFile: 'ファイルを選ぶ', chooseFolder: 'フォルダーを選ぶ',
    hint: 'FIT ファイル：Garmin（GARMIN\\Activity）や Wahoo からコピー、または Garmin Connect から書き出し。Strava：設定 › マイアカウント › アカウントのダウンロードまたは削除 › アーカイブをリクエスト。',
    tag: '.fit・.fit.gz・.gpx・.tcx と、運動の名前つきの Strava の一括書き出しに対応。ルートは地図なしで描きます（地図を読み込まないので、場所がどこにも送られません）。',
    none: '運動が見つかりませんでした。.fit・.gpx・.tcx か、Strava の書き出しの zip を選んでください。', title: '{n} 件の運動',
    find: '探す…', allSports: 'すべての種目', dist: '距離', time: '時間', moving: '動いていた時間', pace: 'ペース', speed: '速さ', ascent: '登り', avgHr: '平均心拍', maxHr: '最大心拍', cal: 'カロリー',
    elev: '高さ', hr: '心拍', noRoute: 'この運動には GPS の位置がありません（室内やトレッドミル）。', crcBad: 'ファイルのチェックサムが合いません。壊れている可能性があります。読めたところまで表示しています。',
    save: 'この運動を保存：', saveAll: 'すべての運動', years: '年ごとの合計', count: '回数', unit: '単位', saved: '{f} を保存しました。', yearTitle: '年ごとの合計',
    allGpx: 'すべての運動を GPX で（1 つの zip）', allTcx: 'すべての運動を TCX で（1 つの zip）', allCsv: 'すべての運動を CSV で（1 つの zip）', working: '保存中… {n} 件中 {i} 件',
    proTitle: 'Fitpeek 完全版', proBody: 'すべての運動をまとめて GPX・TCX・CSV に変換（Strava の書き出しや Garmin のフォルダーまるごと）、年ごと・種目ごとの合計も見られます。',
  },
};

const isAct = (p) => /\.(fit|gpx|tcx)(\.gz)?$/i.test(p);
function load(path, bytes) {
  const raw = /\.gz$/i.test(path) ? gunzipSync(bytes) : bytes;
  const base = path.toLowerCase().replace(/\.gz$/, '');
  if (base.endsWith('.fit')) return fitActivity(raw);
  const text = new TextDecoder().decode(raw);
  return base.endsWith('.gpx') ? gpxActivity(text) : tcxActivity(text);
}

async function parse(list, busy, t) {
  const files = []; let csv = null;
  for (const { file, path } of list) {
    if (/\.zip$/i.test(path)) {
      const uz = new Unzip(); uz.register(UnzipInflate); const done = [];
      uz.onfile = (f) => { if (!isAct(f.name) && !/(^|\/)activities\.csv$/i.test(f.name)) return; const parts = []; let len = 0; f.ondata = (e, d, fin) => { if (e) throw e; parts.push(d); len += d.length; if (fin) { const u = new Uint8Array(len); let o = 0; for (const x of parts) { u.set(x, o); o += x.length; } done.push([f.name, u]); } }; f.start(); };
      const r = file.stream().getReader();
      for (;;) { const { value, done: end } = await r.read(); uz.push(value || new Uint8Array(0), !!end); while (done.length) { const [n, u] = done.shift(); if (/activities\.csv$/i.test(n)) csv = new TextDecoder().decode(u); else files.push([n, u]); } if (end) break; }
    } else if (/(^|\/)activities\.csv$/i.test(path)) csv = await file.text();
    else if (isAct(path)) files.push([path, new Uint8Array(await file.arrayBuffer())]);
  }
  const idx = csv ? stravaIndex(csv) : new Map();
  const acts = []; let i = 0;
  for (const [p, u] of files) {
    if (++i % 20 === 0) { busy(t('reading', { n: i + ' / ' + files.length }), i / files.length); await new Promise((r) => setTimeout(r, 0)); }
    let a; try { a = load(p, u); } catch (e) { continue; }
    if (!a.points.length && !a.totals.distance) continue;
    const key = p.toLowerCase().replace(/\.gz$/, ''); const info = [...idx.entries()].find(([k]) => key.endsWith(k))?.[1];
    // keep only the summary; the points are read again when the activity is opened
    acts.push({ id: p, file: p.split('/').pop(), name: info?.name || a.name || '', sport: info?.type || a.sport, start: a.start, totals: a.totals, crcOk: a.crcOk !== false, hasRoute: a.points.some((x) => x.lat != null), full: () => { const x = load(p, u); x.name = info?.name || x.name; x.sport = info?.type || x.sport; return x; } });
  }
  acts.sort((a, b) => (b.start || 0) - (a.start || 0));
  return acts.length ? acts : null;
}

const NS = 'http://www.w3.org/2000/svg';
const S = (tag, a = {}, ...k) => { const e = document.createElementNS(NS, tag); for (const [x, v] of Object.entries(a)) if (v != null) e.setAttribute(x, v); e.append(...k.filter((z) => z != null)); return e; };
const CSS = `#fp{display:grid;grid-template-columns:minmax(250px,320px) 1fr;height:calc(100vh - 52px)}
.fp-left{display:flex;flex-direction:column;border-right:1px solid var(--line);background:var(--paper);min-height:0}
.fp-left .tools{display:flex;gap:6px;padding:10px;flex-wrap:wrap}.fp-left input,.fp-left select{padding:6px 9px;border:1px solid var(--line);border-radius:8px;font:inherit;background:var(--bg);color:var(--ink);flex:1 1 110px;min-width:0}
.fp-left ul{list-style:none;margin:0;padding:0;overflow:auto;flex:1}.fp-left li{padding:8px 12px;border-bottom:1px solid var(--line);cursor:pointer;display:flex;flex-direction:column}
.fp-left li:hover,.fp-left li.on{background:var(--accent-soft)}.fp-left li small{color:var(--muted);font-size:12px}
.fp-left .all{padding:8px 10px;border-top:1px solid var(--line);display:flex;gap:6px;flex-wrap:wrap;align-items:center}
.fp-main{overflow:auto;padding:16px 22px}.fp-main h1{font-size:21px;margin:0 0 2px}
.fp-route{background:var(--paper);border:1px solid var(--line);border-radius:10px;max-width:640px}
.fp-chart{background:var(--paper);border:1px solid var(--line);border-radius:10px;margin:6px 0 12px;max-width:900px}
.fp-main.vw{margin:0;max-width:none}
@media (max-width:820px){#fp{grid-template-columns:1fr;height:auto}.fp-left{max-height:45vh}}`;

function mount(root, acts, ctx) {
  const { t, lang } = ctx;
  for (const [id, c] of [['vwCss', VIEW_CSS], ['fpCss', CSS]]) if (!document.getElementById(id)) document.head.append(el('style', { id }, c));
  const loc = lang === 'ja' ? 'ja-JP' : undefined;
  let miles = (navigator.language || '').toLowerCase() === 'en-us';
  const fmtD = new Intl.DateTimeFormat(loc, { dateStyle: 'medium', timeStyle: 'short' });
  const km = (m) => (miles ? `${(m / 1609.344).toFixed(2)} mi` : `${(m / 1000).toFixed(2)} km`);
  const hms = (s) => { s = Math.round(s || 0); const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };
  const paceOf = (a) => { const tm = a.totals.moving || a.totals.elapsed, d = a.totals.distance; if (!tm || !d) return '—'; if (/run|walk|hike/i.test(a.sport)) return hms(tm / (d / (miles ? 1609.344 : 1000))) + (miles ? ' /mi' : ' /km'); return ((d / tm) * (miles ? 2.236936 : 3.6)).toFixed(1) + (miles ? ' mph' : ' km/h'); };
  const sports = [...new Set(acts.map((a) => a.sport))].sort();
  const q = el('input', { type: 'search', placeholder: t('find') }), sp = el('select', {}, el('option', { value: '' }, t('allSports')), ...sports.map((s) => el('option', { value: s }, s)));
  const unitSel = el('select', { title: t('unit') }, el('option', { value: 'km' }, 'km'), el('option', { value: 'mi' }, 'mi')); unitSel.value = miles ? 'mi' : 'km';
  const list = el('ul'), main = el('div', { class: 'fp-main vw' });
  const b1 = el('span'), b2 = el('span');
  const allSel = el('div', { class: 'all' }, el('b', { class: 'small' }, t('saveAll')), b1,
    el('button', { class: 'btn', id: 'allGpx', title: t('allGpx'), onclick: () => saveAll('gpx') }, 'GPX'), el('button', { class: 'btn', title: t('allTcx'), onclick: () => saveAll('tcx') }, 'TCX'), el('button', { class: 'btn', title: t('allCsv'), onclick: () => saveAll('csv') }, 'CSV'),
    el('button', { class: 'btn', id: 'yearsBtn', onclick: showYears }, t('years')), b2);
  root.replaceChildren(el('div', { id: 'fp' }, el('div', { class: 'fp-left' }, el('div', { class: 'tools' }, q, sp, unitSel), list, allSel), main));
  let cur = null;
  function drawList() {
    const s = q.value.trim().toLowerCase();
    const rows = acts.filter((a) => (!sp.value || a.sport === sp.value) && (!s || (a.name + ' ' + a.sport + ' ' + a.file).toLowerCase().includes(s)));
    list.replaceChildren(...rows.slice(0, 1500).map((a) => el('li', { class: a === cur ? 'on' : '', onclick: () => open(a) }, el('b', {}, a.name || a.sport), el('small', {}, `${a.start ? fmtD.format(a.start) : ''} · ${a.sport} · ${km(a.totals.distance || 0)} · ${hms(a.totals.moving || a.totals.elapsed)}`))));
  }
  q.oninput = drawList; sp.onchange = drawList; unitSel.onchange = () => { miles = unitSel.value === 'mi'; drawList(); if (cur) open(cur); };

  function route(points) {
    const ps = points.filter((p) => p.lat != null); if (ps.length < 2) return el('p', { class: 'muted' }, t('noRoute'));
    const lat0 = ps.reduce((a, p) => a + p.lat, 0) / ps.length, kx = Math.cos((lat0 * Math.PI) / 180);
    const xs = ps.map((p) => p.lon * kx), ys = ps.map((p) => -p.lat);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const W = 640, H = 360, pad = 16, sc = Math.min((W - 2 * pad) / (maxX - minX || 1e-9), (H - 2 * pad) / (maxY - minY || 1e-9));
    const X = (i) => pad + (xs[i] - minX) * sc + ((W - 2 * pad) - (maxX - minX) * sc) / 2, Y = (i) => pad + (ys[i] - minY) * sc + ((H - 2 * pad) - (maxY - minY) * sc) / 2;
    const step = Math.max(1, Math.floor(ps.length / 2000)); let d = '';
    for (let i = 0; i < ps.length; i += step) d += (d ? 'L' : 'M') + X(i).toFixed(1) + ',' + Y(i).toFixed(1);
    const n = ps.length - 1;
    return S('svg', { class: 'fp-route', viewBox: `0 0 ${W} ${H}`, width: '100%' }, S('path', { d, fill: 'none', stroke: '#ef4444', 'stroke-width': 3, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }),
      S('circle', { cx: X(0), cy: Y(0), r: 6, fill: '#16a34a' }), S('circle', { cx: X(n), cy: Y(n), r: 6, fill: '#111827' }));
  }
  function chart(points, get, label, color, fmt) {
    const ps = points.filter((p) => get(p) != null && p.dist != null); if (ps.length < 2) return null;
    const W = 900, H = 140, pad = 34; const step = Math.max(1, Math.floor(ps.length / 900)); const sel = ps.filter((_, i) => i % step === 0);
    const vs = sel.map(get); let lo = Math.min(...vs), hi = Math.max(...vs); if (hi - lo < 1e-9) { hi += 1; lo -= 1; }
    const d0 = sel[0].dist, d1 = sel[sel.length - 1].dist || 1;
    const X = (p) => pad + ((p.dist - d0) / (d1 - d0 || 1)) * (W - pad - 8), Y = (v) => 8 + (1 - (v - lo) / (hi - lo)) * (H - 28);
    const d = sel.map((p, i) => (i ? 'L' : 'M') + X(p).toFixed(1) + ',' + Y(get(p)).toFixed(1)).join('');
    return [el('h3', { style: 'margin:10px 0 0;font-size:14px' }, label), S('svg', { class: 'fp-chart', viewBox: `0 0 ${W} ${H}`, width: '100%' },
      S('path', { d, fill: 'none', stroke: color, 'stroke-width': 1.6 }), S('text', { x: 2, y: 14, 'font-size': 11, fill: 'currentColor' }, fmt(hi)), S('text', { x: 2, y: H - 22, 'font-size': 11, fill: 'currentColor' }, fmt(lo)),
      S('text', { x: W - 8, y: H - 4, 'font-size': 11, 'text-anchor': 'end', fill: 'currentColor' }, km(d1)))];
  }
  function open(a) {
    cur = a; drawList();
    const x = a.full();
    const tile = (v, k) => el('div', {}, el('b', {}, v), el('span', {}, k));
    const tt = x.totals;
    const isPace = /run|walk|hike/i.test(x.sport);
    main.replaceChildren(el('h1', {}, x.name || x.sport), el('p', { class: 'muted' }, `${x.start ? fmtD.format(x.start) : ''} · ${x.sport} · ${a.file}`),
      x.crcOk === false ? el('p', { class: 'note warn' }, t('crcBad')) : '',
      el('div', { class: 'tiles' }, tile(km(tt.distance || 0), t('dist')), tile(hms(tt.elapsed), t('time')), tt.moving ? tile(hms(tt.moving), t('moving')) : '', tile(paceOf(x), isPace ? t('pace') : t('speed')), tile((tt.ascent || 0) + ' m', t('ascent')),
        tt.avgHr ? tile(String(tt.avgHr), t('avgHr')) : '', tt.maxHr ? tile(String(tt.maxHr), t('maxHr')) : '', tt.calories ? tile(String(tt.calories), t('cal')) : ''),
      el('div', { class: 'tools' }, el('span', { class: 'muted' }, t('save')),
        el('button', { class: 'btn', id: 'oneGpx', onclick: () => one(x, 'gpx') }, 'GPX'), el('button', { class: 'btn', onclick: () => one(x, 'tcx') }, 'TCX'), el('button', { class: 'btn', onclick: () => one(x, 'csv') }, 'CSV')),
      route(x.points),
      ...(chart(x.points, (p) => p.ele, t('elev') + ' (m)', '#16a34a', (v) => Math.round(v) + ' m') || []),
      ...(chart(x.points, (p) => p.hr, t('hr') + ' (bpm)', '#ef4444', (v) => Math.round(v)) || []),
      ...(chart(x.points, (p) => (p.speed != null ? p.speed : null), isPace ? t('pace') : t('speed'), '#2563eb', (v) => (isPace ? (v > 0.3 ? hms((miles ? 1609.344 : 1000) / v) : '—') : (v * (miles ? 2.236936 : 3.6)).toFixed(1))) || []));
    main.scrollTop = 0;
  }
  const fileBase = (a) => safeName(`${a.start ? a.start.toISOString().slice(0, 10) : 'activity'} ${a.name || a.sport}`);
  const build = (x, kind) => kind === 'gpx' ? new Blob([toGpx(x)], { type: 'application/gpx+xml' }) : kind === 'tcx' ? new Blob([toTcx(x)], { type: 'application/vnd.garmin.tcx+xml' }) : new Blob(['\ufeff' + toCsv(toCsvRows(x))], { type: 'text/csv' });
  async function one(x, kind) { const n = await saveTo(null, fileBase(x) + '.' + kind, build(x, kind), new Set()); ctx.toast(t('saved', { f: n })); ctx.saved(); }
  async function saveAll(kind) {
    if (ctx.needFull(() => saveAll(kind))) return;
    let dir = null; try { dir = await pickOutputFolder(); } catch (e) { return; }
    const out = new ZipOut(`Fitpeek ${kind.toUpperCase()} ${new Date().toISOString().slice(0, 10)}`, dir); const used = new Set(); let i = 0;
    for (const a of acts) {
      if (++i % 10 === 0) ctx.busy(t('working', { i, n: acts.length }), i / acts.length);
      let x; try { x = a.full(); } catch (e) { continue; }
      let n = fileBase(x) + '.' + kind, k = 2; while (used.has(n.toLowerCase())) n = fileBase(x) + ` (${k++}).` + kind; used.add(n.toLowerCase());
      await out.add(n, new Uint8Array(await build(x, kind).arrayBuffer()), x.start || undefined);
    }
    const files = await out.close(); ctx.back(); ctx.toast(t('saved', { f: files.join(', ') })); ctx.saved();
  }
  function showYears() {
    if (ctx.needFull(showYears)) return;
    cur = null; drawList();
    const ys = yearTotals(acts);
    main.replaceChildren(el('h1', {}, t('yearTitle')), el('table', { class: 'grid', id: 'yearTable' }, el('tr', {}, el('th', {}, ''), el('th', {}, ''), el('th', { class: 'n' }, t('count')), el('th', { class: 'n' }, t('dist')), el('th', { class: 'n' }, t('time')), el('th', { class: 'n' }, t('ascent'))),
      ...ys.map((y) => el('tr', {}, el('td', {}, String(y.year)), el('td', {}, y.sport), el('td', { class: 'n' }, String(y.count)), el('td', { class: 'n' }, km(y.distance)), el('td', { class: 'n' }, hms(y.time)), el('td', { class: 'n' }, Math.round(y.ascent) + ' m')))));
  }
  function refresh() { b1.replaceChildren(ctx.badge() || ''); b2.replaceChildren(ctx.badge() || ''); }
  refresh(); open(acts[0]);
  return { refresh };
}

startApp({ key: 'fitpeek', name: 'Fitpeek', sku: 'fitpeek_full', storeId: '', version: VERSION, live: false, T, parse, mount,
  title: (d, t) => t('title', { n: d.length.toLocaleString() }) });
