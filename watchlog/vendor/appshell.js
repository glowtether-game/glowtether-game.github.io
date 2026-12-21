// The common start of the 12/21 viewer apps: texts, the full version (Store add-on), start screen, busy, messages, files in.
// The app gives: key, name, sku, storeId, version, live, T (en/ja) and open(list) -> Promise<bool> (true = the viewer is shown).
import { filesFromDrop, filesFromInput } from './zipout.js';
import { makePro } from './pro.js';
import { makeNudge } from './nudge.js';
import { showMore } from './more.js';
import { LANG, makeT, $, el, showPro, withPro, dropZone, FULL_BADGE } from './appkit.js';

export const BASE_TEXT = {
  en: { reading: 'Reading…', err: 'Something went wrong: {m}', privacy: 'Privacy', back: '← Open another', saved: 'Saved {f}.', save: 'Save', chooseFile: 'Choose files', chooseFolder: 'Choose a folder', showMore: 'Show more', none: 'Nothing was found in these files.' },
  ja: { reading: '読み込み中…', err: '問題が起きました：{m}', privacy: 'プライバシー', back: '← 別のファイルを開く', saved: '{f} を保存しました。', save: '保存', chooseFile: 'ファイルを選ぶ', chooseFolder: 'フォルダーを選ぶ', showMore: 'さらに表示', none: 'このファイルからは何も見つかりませんでした。' },
};

export function startApp(cfg) {
  const T = { en: { ...BASE_TEXT.en, ...cfg.T.en }, ja: { ...BASE_TEXT.ja, ...cfg.T.ja } };
  withPro(T, cfg.name);
  const t = makeT(T);
  const pro = makePro({ sku: cfg.sku, storeId: cfg.storeId || '', key: cfg.key + '-pro', live: !!cfg.live });
  const nudge = makeNudge({ app: cfg.name, storeId: cfg.storeId || '', key: cfg.key, lang: LANG, where: () => pro.where(), listed: !!cfg.live });
  $('ver').textContent = 'v' + cfg.version;
  const full = () => !pro.live() || pro.has();
  const show = (id) => { $('start').hidden = id !== 'start'; $('busy').hidden = id !== 'busy'; $('viewer').hidden = id !== 'viewer'; $('backBtn').hidden = id !== 'viewer'; $('main').hidden = id === 'viewer'; $('foot').hidden = id === 'viewer'; };
  const busy = (m, p) => { show('busy'); $('busyText').textContent = m; $('bar').hidden = p === undefined; $('bar').value = p || 0; };
  const alertBox = (m) => { $('msg').textContent = m || ''; $('msg').hidden = !m; };
  const toast = (m) => { const d = el('div', { class: 'toast', role: 'status' }, m); document.body.append(d); setTimeout(() => d.remove(), 5000); };
  /** Wrap a full-version action: runs it, or shows the dialog (and runs it after a purchase). */
  const lock = (fn, after) => (...a) => { if (!full()) { showPro(pro, t, () => { if (after) after(); fn(...a); }); return; } return fn(...a); };
  const badge = () => (full() ? null : el('span', { class: 'badge' }, FULL_BADGE));
  const shell = { t, pro, nudge, full, show, busy, alertBox, toast, lock, badge, LANG, refresh: () => {} };
  async function open(list) {
    alertBox(''); if (!list.length) return;
    busy(t('reading'));
    try { const ok = await cfg.open(list, shell); if (ok) { show('viewer'); nudge.success(); } else if (ok === false) { show('start'); alertBox(t('none')); } }
    catch (e) { console.warn(e); show('start'); alertBox(e.userMessage || t('err', { m: e.message || String(e) })); }
  }
  shell.open = open;
  $('fileBtn').onclick = () => $('fileIn').click();
  if ($('dirBtn')) $('dirBtn').onclick = () => $('dirIn').click();
  for (const i of ['fileIn', 'dirIn']) if ($(i)) $(i).onchange = (e) => { open(filesFromInput(e.target.files)); e.target.value = ''; };
  $('backBtn').onclick = () => { if (cfg.close) cfg.close(); $('viewer').replaceChildren(); $('docname').textContent = ''; show('start'); };
  dropZone(open, filesFromDrop);
  Promise.resolve(pro.init()).catch(() => {}).finally(() => nudge.webNote());
  showMore({ from: cfg.key, lang: LANG, where: () => pro.where() });
  window['__' + cfg.key] = shell;
  show('start');
  return shell;
}

/** A simple bar chart (SVG). data: [[label, value]], fmt(value) for the tooltip. */
export function bars(data, label, fmt = (v) => String(Math.round(v)), h = 170) {
  const max = Math.max(1, ...data.map((d) => d[1])), w = 640, bw = w / Math.max(1, data.length);
  const step = data.length > 40 ? Math.ceil(data.length / 20) : data.length > 24 ? 2 : 1;
  const esc = (s) => String(s).replace(/[<&"]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '"': '&quot;' })[c]);
  const box = el('div', { class: 'ax-chart' });
  box.innerHTML = `<svg viewBox="0 0 ${w} ${h + 22}" width="100%" role="img" aria-label="${esc(label)}">${data.map(([k, v], i) => { const bh = (v / max) * h; return `<rect x="${i * bw + 1}" y="${h - bh}" width="${Math.max(1, bw - 2)}" height="${bh}" rx="2" fill="var(--accent)"><title>${esc(k)}: ${esc(fmt(v))}</title></rect>${i % step === 0 ? `<text x="${i * bw + bw / 2}" y="${h + 15}" font-size="11" text-anchor="middle" fill="var(--muted)">${esc(k)}</text>` : ''}`; }).join('')}</svg>`;
  return box;
}

/** Ranked list with a soft bar behind each row. rows: [{ name, v, sub? }] */
export function ranked(title, rows, fmt = (v) => String(v), extra = null) {
  const top = Math.max(1, ...rows.map((r) => r.v));
  return el('div', { class: 'ax-card' }, el('h3', {}, title), extra,
    el('ol', { class: 'ax-list' }, ...rows.map((r, k) => el('li', {}, el('span', { class: 'n', title: r.name }, `${k + 1}. ${r.name}`), el('span', { class: 'v' }, fmt(r.v)), el('i', { style: `width:${(r.v / top) * 100}%` })))));
}

export const VIEW_CSS = `table.grid{display:table}#viewer{max-width:1180px;margin:0 auto;padding:18px 16px 40px;width:100%}.ax-top{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:14px}.ax-top .sep{flex:1}
.ax-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:14px}.ax-card{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:14px 16px;box-shadow:var(--shadow);min-width:0}.ax-card h3{margin:0 0 8px;font-size:15px}
.ax-list{margin:0;padding:0;list-style:none}.ax-chart svg{max-height:230px}.ax-list li{position:relative;display:flex;gap:8px;padding:3px 0;font-size:14px}.ax-list .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;z-index:1}.ax-list .v{color:var(--muted);font-variant-numeric:tabular-nums;z-index:1}.ax-list i{position:absolute;left:0;top:3px;bottom:3px;background:var(--accent-soft);border-radius:4px}
.ax-in{padding:7px 10px;border:1px solid var(--line);border-radius:9px;font:inherit;background:var(--bg);color:var(--ink)} select.ax-in{padding:6px 8px}
.ax-menu{position:fixed;z-index:60}`;

/** A small drop-down menu of actions under a button. items: [[label, sub, fn]] */
export function menuAt(anchor, items) {
  const old = document.getElementById('axMenu'); if (old) { old.remove(); return; }
  const menu = el('div', { class: 'menu ax-menu', id: 'axMenu' }, ...items.filter(Boolean).map(([l, s, fn]) => el('button', { onclick: () => { menu.remove(); fn(); } }, l, s ? el('small', {}, s) : null)));
  const r = anchor.getBoundingClientRect(); menu.style.top = r.bottom + 6 + 'px'; menu.style.right = Math.max(8, innerWidth - r.right) + 'px';
  document.body.append(menu);
  setTimeout(() => document.addEventListener('click', function off(e) { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('click', off); } }), 0);
}
