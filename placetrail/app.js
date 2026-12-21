import { Unzip, UnzipInflate } from './vendor/fflate.js';
import { filesFromDrop, filesFromInput } from './vendor/zipout.js';
import { makePro } from './vendor/pro.js';
import { makeNudge } from './vendor/nudge.js';
import { showMore } from './vendor/more.js';
import { LANG, makeT, $, el, saveTo, csvBlob, showPro, withPro, dropZone } from './vendor/appkit.js';
import { readTimeline, buildDays, summary, countryOf, gpx, kml } from './src/timeline.js';

const VERSION = '1.0.1';
const pro = makePro({ sku: 'placetrail_pro', storeId: '9PM74MRVD89Z', key: 'placetrail-pro', live: false });
const T = withPro({
  en: {
    drop: 'Drop your Timeline.json or Google Takeout Location History here', sub: 'See where you went, day by day, on a map. Everything stays on this PC.',
    chooseFile: 'Choose files', chooseFolder: 'Choose a folder', hint: 'Phone: Settings › Location › Timeline › Export Timeline data (Android), or Google Maps › Your Timeline › ⋮ › Location and privacy › Export (iPhone). Older history: Google Takeout › Location History (Timeline).',
    tag: 'The map is drawn on this PC. Your places are never sent anywhere, not even to a map service.', reading: 'Reading… {n}', none: 'No Timeline data was found. Choose Timeline.json, the Semantic Location History folder, or the Takeout zip.',
    tooBig: '{f} is very large ({s} MB) and was skipped. It only has raw points; Semantic Location History or Timeline.json is enough.', err: 'Something went wrong: {m}', privacy: 'Privacy', back: '← Open another',
    days: '{n} days', km: '{n} km', prev: 'Previous day', next: 'Next day', summary: 'Summary', export: 'Save', noDay: 'Nothing recorded on this day.', visit: 'Stayed', unknown: 'Place',
    mode_walk: 'Walking', mode_bike: 'Cycling', mode_car: 'Driving', mode_transit: 'Train / bus', mode_fly: 'Flying', mode_other: 'Moving',
    sumTitle: 'Summary', range: 'Period', all: 'All time', sDays: 'Days with data', sKm: 'Distance', sCountries: 'Countries visited', sPlaces: 'Most visited places', sTimes: 'visits', close: 'Close',
    expGpx: 'GPX (for maps and GPS apps)', expKml: 'KML (Google Earth)', expCsv: 'Table of visits and trips (.csv)', expMiles: 'Mileage log (.csv)', expMilesSub: 'Date, from, to, km and how — for expense or tax records', expRange: 'Saves the period chosen in Summary ({r}).',
    home: 'Home', work: 'Work', saved: 'Saved {f}.', openMap: 'Open in a map ↗',
    proTitle: 'Placetrail Pro', proBody: 'Totals for any year or month (distance, countries and most visited places), and saving as GPX, KML, a table, or a mileage log for expenses.',
  },
  ja: {
    drop: 'Timeline.json か Google Takeout のロケーション履歴をここにドラッグ', sub: '行った場所を、日ごとに地図で見る。すべてこの PC の中で動きます。',
    chooseFile: 'ファイルを選ぶ', chooseFolder: 'フォルダーを選ぶ', hint: 'スマホ：設定 › 位置情報 › タイムライン › タイムライン データをエクスポート（Android）、Google マップ › タイムライン › ⋮ › 位置情報とプライバシー › エクスポート（iPhone）。昔の履歴：Google Takeout › ロケーション履歴（タイムライン）。',
    tag: '地図はこの PC の中で描きます。場所のデータは地図のサービスにも、どこにも送りません。', reading: '読み込み中… {n}', none: 'タイムラインのデータが見つかりませんでした。Timeline.json、Semantic Location History のフォルダー、または Takeout の zip を選んでください。',
    tooBig: '{f} はとても大きい（{s} MB）ため読み飛ばしました。生の点だけのファイルで、Semantic Location History か Timeline.json があれば足ります。', err: '問題が起きました：{m}', privacy: 'プライバシー', back: '← 別のファイルを開く',
    days: '{n} 日', km: '{n} km', prev: '前の日', next: '次の日', summary: 'まとめ', export: '保存', noDay: 'この日は記録がありません。', visit: '滞在', unknown: '場所',
    mode_walk: '徒歩', mode_bike: '自転車', mode_car: '車', mode_transit: '電車・バス', mode_fly: '飛行機', mode_other: '移動',
    sumTitle: 'まとめ', range: '期間', all: '全期間', sDays: '記録のある日', sKm: '移動距離', sCountries: '行った国', sPlaces: 'よく行った場所', sTimes: '回', close: '閉じる',
    expGpx: 'GPX（地図・GPS アプリ用）', expKml: 'KML（Google Earth）', expCsv: '滞在と移動の表（.csv）', expMiles: '移動距離の記録（.csv）', expMilesSub: '日付・出発・到着・km・手段 — 経費や確定申告の記録に', expRange: '「まとめ」で選んだ期間（{r}）を保存します。',
    home: '自宅', work: '職場', saved: '{f} を保存しました。', openMap: '地図で開く ↗',
    proTitle: 'Placetrail Pro', proBody: '年・月ごとのまとめ（移動距離・行った国・よく行った場所）と、GPX・KML・表・経費用の移動距離の記録での保存ができます。',
  },
}, 'Placetrail');
const t = makeT(T);
const nudge = makeNudge({ app: 'Placetrail', storeId: '9PM74MRVD89Z', key: 'placetrail', lang: LANG, where: () => pro.where(), listed: false });
$('ver').textContent = 'v' + VERSION;
const COLORS = { walk: '#16a34a', bike: '#0d9488', car: '#2563eb', transit: '#9333ea', fly: '#ea580c', other: '#64748b' };
const fmtT = new Intl.DateTimeFormat(LANG === 'ja' ? 'ja-JP' : undefined, { hour: '2-digit', minute: '2-digit' });
const fmtD = new Intl.DateTimeFormat(LANG === 'ja' ? 'ja-JP' : undefined, { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' });
const fmtW = new Intl.DateTimeFormat(LANG === 'ja' ? 'ja-JP' : undefined, { weekday: 'short' });
const fmtM = new Intl.DateTimeFormat(LANG === 'ja' ? 'ja-JP' : undefined, { year: 'numeric', month: 'long' });

let countries = [], days = [], idx = 0, range = 'all';
fetch('vendor/countries.json').then((r) => r.json()).then((c) => { countries = c; draw(); }).catch(() => {});

const show = (id) => { $('start').hidden = id !== 'start'; $('busy').hidden = id !== 'busy'; $('viewer').hidden = id !== 'viewer'; $('main').hidden = id === 'viewer'; $('foot').hidden = id === 'viewer'; $('backBtn').hidden = id !== 'viewer'; };
const busy = (m) => { show('busy'); $('busyText').textContent = m; };
const alertBox = (m) => { $('msg').textContent = m || ''; $('msg').hidden = !m; };
const toast = (m) => { const d = el('div', { class: 'toast', role: 'status' }, m); document.body.append(d); setTimeout(() => d.remove(), 6000); };

// ---------- reading ----------
const WANT = (n) => /\.json$/i.test(n) && !/(Settings|Timeline Edits|Encrypted Backups)\.json$/i.test(n);
async function zipJsons(file, onJson) {
  const uz = new Unzip(); uz.register(UnzipInflate); const done = [];
  uz.onfile = (f) => { if (!WANT(f.name)) return; const parts = []; let len = 0; f.ondata = (e, d, fin) => { if (e) throw e; parts.push(d); len += d.length; if (fin) { const u = new Uint8Array(len); let o = 0; for (const p of parts) { u.set(p, o); o += p.length; } done.push([f.name, u]); } }; f.start(); };
  const r = file.stream().getReader();
  for (;;) { const { value, done: end } = await r.read(); uz.push(value || new Uint8Array(0), !!end); while (done.length) { const [n, u] = done.shift(); await onJson(n, u.length, () => new TextDecoder().decode(u)); } if (end) break; }
}
async function open(list) {
  alertBox(''); if (!list.length) return;
  const parts = [], skipped = []; let n = 0;
  const take = async (name, size, text) => {
    if (size > 400 * 1024 * 1024) { skipped.push(t('tooBig', { f: name.split('/').pop(), s: Math.round(size / 1048576) })); return; }
    busy(t('reading', { n: ++n }));
    try { const p = readTimeline(JSON.parse(await text())); if (p.visits.length || p.moves.length || p.points.length) parts.push(p); } catch (e) {}
  };
  try {
    for (const { file, path } of list) {
      if (/\.zip$/i.test(path)) await zipJsons(file, take);
      else if (WANT(path)) await take(path, file.size, () => file.text());
    }
  } catch (e) { show('start'); alertBox(t('err', { m: e.message || String(e) })); return; }
  // raw Records.json only when nothing better was found
  days = buildDays(parts.some((p) => p.visits.length || p.moves.length) ? parts.map((p) => (p.visits.length || p.moves.length ? p : { ...p, points: p.points.length > 50000 ? [] : p.points })) : parts);
  if (!days.length) { show('start'); alertBox(t('none')); return; }
  idx = days.length - 1;
  mount(); show('viewer'); draw();
  if (skipped.length) toast(skipped.join(' '));
  nudge.success();
}

// ---------- viewer ----------
let canvas, ctx, view = { cx: 0.5, cy: 0.5, z: 1 }, listEl, dayList, dateIn, titleEl, sideEl;
const merc = ([lat, lon]) => { const s = Math.sin((Math.max(-85, Math.min(85, lat)) * Math.PI) / 180); return [(lon + 180) / 360, 0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)]; };

function mount() {
  const css = `#ptApp{display:grid;grid-template-columns:240px 1fr 340px;height:calc(100vh - 52px)}
  .pt-days{overflow:auto;border-right:1px solid var(--line);background:var(--paper)} .pt-days h4{margin:0;padding:8px 12px;font-size:12.5px;color:var(--muted);background:var(--hdr);position:sticky;top:0}
  .pt-days button{display:flex;justify-content:space-between;width:100%;border:0;background:none;padding:6px 12px;cursor:pointer;font-size:13.5px;border-bottom:1px solid var(--line)} .pt-days button.on{background:var(--accent-soft);font-weight:600} .pt-days small{color:var(--muted)}
  .pt-map{position:relative;min-width:0;background:#cfe3f3} .pt-map canvas{width:100%;height:100%;display:block;cursor:grab}
  .pt-top{position:absolute;left:10px;right:10px;top:10px;display:flex;gap:6px;align-items:center;flex-wrap:wrap} .pt-top input{font:inherit;padding:5px 8px;border:1px solid var(--line);border-radius:8px;background:var(--paper);color:var(--ink)}
  .pt-top .sep{flex:1} .pt-attr{position:absolute;right:8px;bottom:6px;font-size:10.5px;color:#456;background:#ffffffb0;padding:1px 6px;border-radius:4px}
  .pt-side{overflow:auto;border-left:1px solid var(--line);background:var(--paper);padding:12px 14px} .pt-side h3{margin:0 0 4px;font-size:16px} .pt-side .km{color:var(--muted);font-size:13px;margin-bottom:10px}
  .pt-item{display:grid;grid-template-columns:44px 1fr;gap:8px;padding:8px 0;border-bottom:1px solid var(--line);cursor:pointer} .pt-item .tm{font-size:12px;color:var(--muted)} .pt-item b{font-weight:600}
  .pt-dot{display:inline-block;width:10px;height:10px;border-radius:50%;margin-right:6px;vertical-align:0} .pt-bars div{display:grid;grid-template-columns:110px 1fr 70px;gap:8px;align-items:center;font-size:13px;margin:4px 0} .pt-bars i{display:block;height:10px;border-radius:5px}
  @media (dark-mode){} @media (max-width:900px){#ptApp{grid-template-columns:1fr;height:auto}.pt-days{max-height:25vh}.pt-map{height:60vh}}`;
  document.head.append(el('style', {}, css));
  canvas = el('canvas'); ctx = canvas.getContext('2d');
  dayList = el('div', { class: 'pt-days' });
  dateIn = el('input', { type: 'date', min: days[0].key, max: days[days.length - 1].key, onchange: () => { const i = days.findIndex((d) => d.key >= dateIn.value); if (i >= 0) select(i); } });
  const proB = () => (pro.live() && !pro.has() ? el('span', { class: 'badge' }, 'Pro') : '');
  const top = el('div', { class: 'pt-top' }, el('button', { class: 'btn', title: t('prev'), onclick: () => select(idx - 1) }, '‹'), dateIn, el('button', { class: 'btn', title: t('next'), onclick: () => select(idx + 1) }, '›'), el('span', { class: 'sep' }),
    el('button', { class: 'btn', onclick: () => needPro(openSummary) }, t('summary'), ' ', proB()), el('button', { class: 'btn', onclick: (e) => needPro(() => exportMenu(e.target)) }, t('export'), ' ▾ ', proB()));
  sideEl = el('div', { class: 'pt-side' });
  $('viewer').replaceChildren(el('div', { id: 'ptApp' }, dayList, el('div', { class: 'pt-map' }, canvas, top, el('div', { class: 'pt-attr' }, 'Map outlines: Natural Earth')), sideEl));
  // month groups
  const kids = []; let lastM = '';
  for (let i = days.length - 1; i >= 0; i--) {
    const d = days[i], m = d.key.slice(0, 7);
    if (m !== lastM) { const [y, mo] = m.split('-'); kids.push(el('h4', {}, fmtM.format(new Date(+y, +mo - 1, 1)))); lastM = m; }
    kids.push(el('button', { 'data-i': i, onclick: () => select(i) }, el('span', {}, d.key.slice(8) + ' ' + fmtW.format(new Date(d.key + 'T12:00'))), el('small', {}, d.km ? t('km', { n: d.km < 10 ? d.km.toFixed(1) : Math.round(d.km) }) : '')));
  }
  dayList.replaceChildren(...kids);
  new ResizeObserver(() => draw()).observe(canvas);
  // pan & zoom
  let drag = null;
  canvas.addEventListener('pointerdown', (e) => { drag = [e.clientX, e.clientY, view.cx, view.cy]; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; });
  canvas.addEventListener('pointermove', (e) => { if (!drag) return; const W = canvas.clientWidth * view.z; view.cx = drag[2] - (e.clientX - drag[0]) / W; view.cy = drag[3] - (e.clientY - drag[1]) / W; draw(); });
  canvas.addEventListener('pointerup', () => { drag = null; canvas.style.cursor = 'grab'; });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); const r = canvas.getBoundingClientRect(), W = canvas.clientWidth * view.z; const mx = view.cx + (e.clientX - r.left - r.width / 2) / W, my = view.cy + (e.clientY - r.top - r.height / 2) / W; const k = e.deltaY < 0 ? 1.25 : 0.8; view.z = Math.max(0.8, Math.min(1 << 20, view.z * k)); const W2 = canvas.clientWidth * view.z; view.cx = mx - (e.clientX - r.left - r.width / 2) / W2; view.cy = my - (e.clientY - r.top - r.height / 2) / W2; draw(); }, { passive: false });
  select(idx);
}

function needPro(fn) { if (pro.live() && !pro.has()) { showPro(pro, t, () => { mount(); fn(); }); return; } fn(); }

function fit(lls) {
  if (!lls.length) return;
  const ps = lls.map(merc); let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
  for (const [x, y] of ps) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const w = canvas.clientWidth || 800, h = canvas.clientHeight || 600;
  view.cx = (x0 + x1) / 2; view.cy = (y0 + y1) / 2;
  view.z = Math.min(1 << 16, Math.max(1, Math.min(0.8 / Math.max(x1 - x0, 1e-6), (0.8 * h) / w / Math.max(y1 - y0, 1e-6))));
  if (lls.length === 1 || (x1 - x0 < 1e-5 && y1 - y0 < 1e-5)) view.z = 4000;
}

function placeName(v) {
  if (v.name) return v.name;
  const ty = String(v.type || '').toUpperCase();
  const base = ty === 'HOME' || ty === 'INFERRED_HOME' ? t('home') : ty === 'WORK' || ty === 'INFERRED_WORK' ? t('work') : t('unknown');
  const c = countries.length ? countryOf(v.ll, countries) : '';
  return `${base}${c ? ' · ' + c : ''}`;
}

function select(i) {
  if (i < 0 || i >= days.length) return; idx = i; const d = days[i];
  dateIn.value = d.key;
  for (const b of dayList.querySelectorAll('button')) b.classList.toggle('on', +b.dataset.i === i);
  dayList.querySelector(`button[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' });
  const items = [...d.visits.map((v) => ({ at: v.start, v })), ...d.moves.map((m) => ({ at: m.start, m }))].sort((a, b) => a.at - b.at);
  sideEl.replaceChildren(el('h3', {}, fmtD.format(new Date(d.key + 'T12:00'))), el('div', { class: 'km' }, t('km', { n: (d.km || 0).toFixed(1) })),
    ...(items.length ? items.map(({ v, m }, k) => v
      ? el('div', { class: 'pt-item', onclick: () => { fit([v.ll]); draw(); } }, el('span', { class: 'tm' }, v.start ? fmtT.format(v.start) : ''), el('div', {}, el('b', {}, `${k + 1}. ${placeName(v)}`), el('div', { class: 'tm' }, (v.address ? v.address + ' · ' : '') + `${t('visit')} ${v.start && v.end ? fmtT.format(v.start) + '–' + fmtT.format(v.end) : ''}`), el('a', { class: 'link', href: `https://www.google.com/maps/search/?api=1&query=${v.ll[0]},${v.ll[1]}`, target: '_blank', rel: 'noopener noreferrer', onclick: (e) => e.stopPropagation() }, t('openMap'))))
      : el('div', { class: 'pt-item', onclick: () => { fit(m.path); draw(); } }, el('span', { class: 'tm' }, m.start ? fmtT.format(m.start) : ''), el('div', {}, el('span', { class: 'pt-dot', style: `background:${COLORS[m.mode]}` }), t('mode_' + m.mode) + ' · ' + t('km', { n: m.km.toFixed(1) }))))
      : [el('p', { class: 'tm' }, d.points.length ? '' : t('noDay'))]));
  fit([...d.visits.map((v) => v.ll), ...d.moves.flatMap((m) => m.path), ...d.points.map((p) => p.ll)]);
  draw();
}

function draw() {
  if (!canvas || !days.length) return;
  const dpr = devicePixelRatio || 1, w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  canvas.width = w * dpr; canvas.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const W = w * view.z;
  const P = (ll) => { const [x, y] = merc(ll); return [(x - view.cx) * W + w / 2, (y - view.cy) * W + h / 2]; };
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  ctx.fillStyle = dark ? '#16273a' : '#cfe3f3'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = dark ? '#2a3038' : '#f4f1ea'; ctx.strokeStyle = dark ? '#4a525e' : '#b9b3a6'; ctx.lineWidth = 0.8;
  for (const c of countries) {
    const polys = c.g.t === 'Polygon' ? [c.g.c] : c.g.c;
    ctx.beginPath();
    for (const poly of polys) for (const ring of poly) ring.forEach(([lon, lat], k) => { const [x, y] = P([lat, lon]); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.fill('evenodd'); ctx.stroke();
  }
  const d = days[idx];
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (d.points.length > 1) { ctx.strokeStyle = '#64748b'; ctx.lineWidth = 3; ctx.beginPath(); d.points.forEach((p, k) => { const [x, y] = P(p.ll); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); }
  for (const m of d.moves) { ctx.strokeStyle = COLORS[m.mode]; ctx.lineWidth = 4; ctx.beginPath(); m.path.forEach((p, k) => { const [x, y] = P(p); k ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.stroke(); }
  const items = [...d.visits.map((v) => ({ at: v.start, v })), ...d.moves.map((m) => ({ at: m.start }))].sort((a, b) => a.at - b.at);
  // scale bar
  const mPerPx = (40075016 * Math.cos((((Math.atan(Math.sinh(Math.PI * (1 - 2 * view.cy))) * 180) / Math.PI) * Math.PI) / 180)) / W;
  const nice = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000, 50000, 100000, 200000, 500000, 1000000, 2000000, 5000000];
  const len = nice.find((x) => x / mPerPx >= 60) || nice[nice.length - 1];
  const px = len / mPerPx; ctx.fillStyle = dark ? '#cbd5e1' : '#334155'; ctx.fillRect(12, h - 18, px, 3); ctx.font = '11px Segoe UI, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText(len >= 1000 ? len / 1000 + ' km' : len + ' m', 12, h - 21);
  items.forEach(({ v }, k) => { if (!v) return; const [x, y] = P(v.ll); ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fill(); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.font = '600 11px Segoe UI, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(k + 1), x, y + 0.5); });
}

// ---------- Pro: summary and exports ----------
function rangeDays() { return range === 'all' ? days : days.filter((d) => d.key.startsWith(range)); }
function rangeLabel() { if (range === 'all') return t('all'); const [y, m] = range.split('-'); return m ? fmtM.format(new Date(+y, +m - 1, 1)) : y; }
function openSummary() {
  const years = [...new Set(days.map((d) => d.key.slice(0, 4)))], months = [...new Set(days.map((d) => d.key.slice(0, 7)))].reverse();
  const sel = el('select', { onchange: () => { range = sel.value; render(); } }, el('option', { value: 'all' }, t('all')), ...years.reverse().map((y) => el('option', { value: y }, y)), ...months.map((m) => el('option', { value: m }, fmtM.format(new Date(+m.slice(0, 4), +m.slice(5) - 1, 1)))));
  sel.value = range;
  const body = el('div');
  const render = () => {
    const s = summary(rangeDays(), countries); const max = Math.max(1, ...Object.values(s.byMode));
    body.replaceChildren(
      el('ul', { class: 'stats' }, el('li', {}, el('b', {}, s.days.toLocaleString()), el('span', {}, t('sDays'))), el('li', {}, el('b', {}, Math.round(s.total).toLocaleString() + ' km'), el('span', {}, t('sKm'))), el('li', {}, el('b', {}, String(s.countries.length)), el('span', {}, t('sCountries')))),
      el('div', { class: 'pt-bars' }, ...Object.entries(s.byMode).sort((a, b) => b[1] - a[1]).map(([m, v]) => el('div', {}, el('span', {}, t('mode_' + m)), el('i', { style: `width:${(v / max) * 100}%;background:${COLORS[m]}` }), el('span', { class: 'tm' }, Math.round(v).toLocaleString() + ' km')))),
      s.countries.length ? el('p', {}, el('b', {}, t('sCountries') + ': '), s.countries.join(', ')) : '',
      el('h4', {}, t('sPlaces')), el('ol', {}, ...s.places.slice(0, 15).map((p) => el('li', {}, `${placeName(p)} — ${p.n} ${t('sTimes')}`))));
  };
  render();
  const back = el('div', { class: 'modal-back', onclick: (e) => { if (e.target === back) back.remove(); } }, el('div', { class: 'modal', style: 'max-width:620px;max-height:86vh;overflow:auto' }, el('h2', {}, t('sumTitle')), el('label', {}, t('range') + ' ', sel), body, el('button', { class: 'btn', onclick: () => back.remove() }, t('close'))));
  document.body.append(back);
}
function exportMenu(anchor) {
  const old = document.getElementById('ptMenu'); if (old) { old.remove(); return; }
  const stamp = range === 'all' ? 'all' : range;
  const save = async (name, blob) => { const n = await saveTo(null, name, blob, new Set()); toast(t('saved', { f: n })); nudge.success(); };
  const item = (label, sub, fn) => el('button', { onclick: () => { menu.remove(); fn(); } }, label, el('small', {}, sub));
  const menu = el('div', { class: 'menu', id: 'ptMenu', style: 'position:fixed;z-index:60;min-width:300px' },
    el('p', { class: 'small', style: 'margin:4px 8px;color:var(--muted)' }, t('expRange', { r: rangeLabel() })),
    item(t('expGpx'), '', () => save(`Placetrail ${stamp}.gpx`, new Blob([gpx(rangeDays())], { type: 'application/gpx+xml' }))),
    item(t('expKml'), '', () => save(`Placetrail ${stamp}.kml`, new Blob([kml(rangeDays())], { type: 'application/vnd.google-earth.kml+xml' }))),
    item(t('expCsv'), '', () => { const rows = [['date', 'start', 'end', 'kind', 'place or mode', 'lat', 'lon', 'km']]; for (const d of rangeDays()) { for (const v of d.visits) rows.push([d.key, v.start ? fmtT.format(v.start) : '', v.end ? fmtT.format(v.end) : '', 'visit', placeName(v), v.ll[0], v.ll[1], '']); for (const m of d.moves) rows.push([d.key, m.start ? fmtT.format(m.start) : '', m.end ? fmtT.format(m.end) : '', 'trip', t('mode_' + m.mode), m.path[0][0], m.path[0][1], m.km.toFixed(2)]); } save(`Placetrail ${stamp}.csv`, csvBlob(rows)); }),
    item(t('expMiles'), t('expMilesSub'), () => { const rows = [['date', 'start time', 'end time', 'from (lat, lon)', 'to (lat, lon)', 'km', 'how']]; let tot = 0; for (const d of rangeDays()) for (const m of d.moves) { tot += m.km; const a = m.path[0], b = m.path[m.path.length - 1]; rows.push([d.key, m.start ? fmtT.format(m.start) : '', m.end ? fmtT.format(m.end) : '', `${a[0].toFixed(5)}, ${a[1].toFixed(5)}`, `${b[0].toFixed(5)}, ${b[1].toFixed(5)}`, m.km.toFixed(2), t('mode_' + m.mode)]); } rows.push(['', '', '', '', 'Total', tot.toFixed(2), '']); save(`Placetrail mileage ${stamp}.csv`, csvBlob(rows)); }));
  const r = anchor.getBoundingClientRect(); menu.style.top = r.bottom + 6 + 'px'; menu.style.right = Math.max(8, innerWidth - r.right) + 'px';
  document.body.append(menu);
  setTimeout(() => document.addEventListener('click', function off(e) { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('click', off); } }), 0);
}

$('fileBtn').onclick = () => $('fileIn').click();
$('dirBtn').onclick = () => $('dirIn').click();
for (const i of ['fileIn', 'dirIn']) $(i).onchange = (e) => { open(filesFromInput(e.target.files)); e.target.value = ''; };
$('backBtn').onclick = () => { days = []; $('viewer').replaceChildren(); show('start'); };
dropZone(open, filesFromDrop);
Promise.resolve(pro.init()).catch(() => {}).finally(() => nudge.webNote());
showMore({ from: 'placetrail', lang: LANG, where: () => pro.where() });
window.__placetrail = { open, pro, get days() { return days; }, select };
show('start');
