// The common shell of the 12/21 apps that have their own viewer (Ordertally, Pstpeek, Treepeek, Fitpeek):
// start screen, files in, the busy screen, the Full version check, nudges. The app gives parse() and mount().
import { filesFromDrop, filesFromInput } from './zipout.js';
import { makePro } from './pro.js';
import { makeNudge } from './nudge.js';
import { showMore } from './more.js';
import { LANG, makeT, $, el, showPro, withPro, dropZone } from './appkit.js';

export const SHELL = {
  en: { reading: 'Reading… {n}', err: 'Something went wrong: {m}', privacy: 'Privacy', back: '← Open another' },
  ja: { reading: '読み込み中… {n}', err: '問題が起きました：{m}', privacy: 'プライバシー', back: '← 別のファイルを開く' },
};

export function toast(m) { const d = el('div', { class: 'toast', role: 'status' }, m); document.body.append(d); setTimeout(() => d.remove(), 5000); return d; }

/** cfg: { key, name, sku, storeId, version, live, T, parse(list, busy, t) -> data|null, mount(root, data, ctx) -> viewer, title(data, t) } */
export function startApp(cfg) {
  const T = cfg.T; for (const l of Object.keys(SHELL)) T[l] = { ...SHELL[l], ...(T[l] || {}) };
  withPro(T, cfg.name);
  const t = makeT(T);
  const pro = makePro({ sku: cfg.sku, storeId: cfg.storeId || '', key: cfg.key + '-pro', live: !!cfg.live });
  const nudge = makeNudge({ app: cfg.name, storeId: cfg.storeId || '', key: cfg.key, lang: LANG, where: () => pro.where(), listed: !!cfg.live });
  $('ver').textContent = 'v' + cfg.version;
  let viewer = null;
  const show = (id) => { $('start').hidden = id !== 'start'; $('busy').hidden = id !== 'busy'; $('viewer').hidden = id !== 'viewer'; $('main').hidden = id === 'viewer'; $('foot').hidden = id === 'viewer'; $('backBtn').hidden = id !== 'viewer'; };
  const busy = (m, p) => { show('busy'); $('busyText').textContent = m; $('bar').hidden = p === undefined; $('bar').value = p || 0; };
  const alertBox = (m) => { $('msg').textContent = m || ''; $('msg').hidden = !m; };
  const isFull = () => !pro.live() || pro.has();
  /** Runs fn now if the full version is there; otherwise shows the dialog and runs fn after a purchase. Returns true when blocked. */
  const needFull = (fn) => { if (isFull()) return false; showPro(pro, t, () => { viewer && viewer.refresh && viewer.refresh(); fn && fn(); }); return true; };
  const ctx = { t, lang: LANG, isFull, needFull, toast, busy, back: () => show('viewer'), saved: () => nudge.success(), badge: () => (isFull() ? null : el('span', { class: 'badge' }, t('fullBadge'))) };

  async function open(list) {
    alertBox(''); if (!list.length) return;
    busy(t('reading', { n: '' }));
    let data;
    try { data = await cfg.parse(list, (m, p) => busy(m, p), t); } catch (e) { console.warn(e); show('start'); alertBox(e.userMessage || t('err', { m: e.message || String(e) })); return; }
    if (!data) { show('start'); alertBox(t('none')); return; }
    $('docname').textContent = cfg.title ? cfg.title(data, t) : '';
    show('viewer');
    try { viewer = cfg.mount($('viewer'), data, ctx); } catch (e) { console.warn(e); show('start'); alertBox(t('err', { m: e.message || String(e) })); return; }
    nudge.success();
  }
  $('fileBtn').onclick = () => $('fileIn').click();
  if ($('dirBtn')) $('dirBtn').onclick = () => $('dirIn').click();
  for (const i of ['fileIn', 'dirIn']) if ($(i)) $(i).onchange = (e) => { open(filesFromInput(e.target.files)); e.target.value = ''; };
  $('backBtn').onclick = () => { if (viewer && viewer.close) viewer.close(); $('viewer').replaceChildren(); viewer = null; $('docname').textContent = ''; show('start'); };
  dropZone(open, filesFromDrop);
  Promise.resolve(pro.init()).catch(() => {}).finally(() => nudge.webNote());
  showMore({ from: cfg.key, lang: LANG, where: () => pro.where() });
  window['__' + cfg.key] = { open, pro, get viewer() { return viewer; } };
  show('start');
  return { t, pro };
}

/** A simple bar chart as SVG: bars = [{ label, value }] */
export function barChart(bars, { height = 180, fmt = (v) => String(v), color = 'var(--accent)' } = {}) {
  const NS = 'http://www.w3.org/2000/svg';
  const max = Math.max(1, ...bars.map((b) => b.value)); const w = Math.max(300, bars.length * 34);
  const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', `0 0 ${w} ${height + 34}`); svg.setAttribute('class', 'chart'); svg.style.width = '100%'; svg.style.maxWidth = w + 'px';
  const bw = w / Math.max(1, bars.length);
  bars.forEach((b, i) => {
    const h = Math.round((b.value / max) * height);
    const r = document.createElementNS(NS, 'rect'); r.setAttribute('x', i * bw + 4); r.setAttribute('y', height - h + 14); r.setAttribute('width', Math.max(2, bw - 8)); r.setAttribute('height', h); r.setAttribute('rx', 3); r.setAttribute('fill', color);
    const tt = document.createElementNS(NS, 'title'); tt.textContent = `${b.label}: ${fmt(b.value)}`; r.append(tt); svg.append(r);
    const tx = document.createElementNS(NS, 'text'); tx.setAttribute('x', i * bw + bw / 2); tx.setAttribute('y', height + 30); tx.setAttribute('text-anchor', 'middle'); tx.setAttribute('font-size', '11'); tx.setAttribute('fill', 'currentColor'); tx.textContent = b.label; svg.append(tx);
    if (b.value) { const v = document.createElementNS(NS, 'text'); v.setAttribute('x', i * bw + bw / 2); v.setAttribute('y', height - h + 10); v.setAttribute('text-anchor', 'middle'); v.setAttribute('font-size', '10'); v.setAttribute('fill', 'currentColor'); v.setAttribute('opacity', '.7'); v.textContent = fmt(b.value); svg.append(v); }
  });
  return svg;
}

export const VIEW_CSS = `
.vw{max-width:1180px;margin:0 auto;padding:18px 16px 40px}
.vw h2{font-size:17px;margin:22px 0 8px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:10px;margin:0 0 14px}
.tiles div{background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:10px 12px}
.tiles b{display:block;font-size:21px}.tiles span{color:var(--muted);font-size:12.5px}
.vw table.grid{border-collapse:collapse;width:100%;background:var(--paper);border:1px solid var(--line);border-radius:10px;overflow:hidden;font-size:14px}
.vw table.grid th,.vw table.grid td{padding:6px 10px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}
.vw table.grid th{background:var(--hdr);font-weight:600;font-size:13px}
.vw table.grid td.n,.vw table.grid th.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.vw .tools{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0}
.vw .tools input[type=search],.vw .tools input[type=date],.vw .tools select{padding:6px 10px;border:1px solid var(--line);border-radius:8px;font:inherit;background:var(--paper);color:var(--ink)}
.vw .tools input[type=search]{flex:1 1 220px}
.vw .muted{color:var(--muted);font-size:13px}
.vw .scroller{overflow:auto;max-height:60vh;border-radius:10px}
.chart{display:block;margin:6px 0 4px;color:var(--muted)}
@media print{.bar,.foot,.vw .tools,.noprint{display:none!important}.vw .scroller{max-height:none;overflow:visible}}
`;
