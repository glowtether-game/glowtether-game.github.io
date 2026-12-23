// Helpers shared by the 12/23 (second) set of Store apps: table builders, JSON files, SQLite, OLE compound files. No DOM.
import { mdToHtml } from './mdlite.js';
import { bytesOf, textOf, expand, base, ym, tally, byKey, byCount, round2, parseXml, kids, escHtml, sniffType, text as nodeText } from './util.js';
export const col = (k, label, o = {}) => ({ k, label, ...o });
export const table = (title, cols, rows, o = {}) => ({ kind: 'table', title, cols, rows, ...o });
/** Table from plain objects or arrays: columns are taken from the header list. */
export function autoTable(title, head, rows, o = {}) {
  const cols = head.map((h, i) => { let num = 0, seen = 0; for (const r of rows) { const v = r[i]; if (v == null || v === '') continue; seen++; if (typeof v === 'number') num++; if (seen > 60) break; } return { k: 'c' + i, label: String(h || i + 1), num: seen > 0 && num === seen }; });
  return table(title, cols, rows.map((r) => { const x = {}; cols.forEach((c, i) => { x[c.k] = r[i]; }); return x; }), o);
}
export async function jsonFiles(list, re = /\.json$/i) {
  const out = [];
  for (const { path, file } of await expand(list, (p) => re.test(p))) { try { out.push({ path, name: base(path), json: JSON.parse((await textOf(file)).replace(/^\ufeff/, '')) }); } catch (e) { /* not JSON: skipped */ } }
  return out;
}
export async function textFiles(list, re) { const out = []; for (const { path, file } of await expand(list, (p) => re.test(p))) out.push({ path, name: base(path), text: await textOf(file) }); return out; }
export const months = (rows, dateOf, valOf = () => 1) => byKey(tally(rows.filter((r) => dateOf(r) && !isNaN(dateOf(r))), (r) => ym(dateOf(r)), valOf)).map(([k, v]) => [k, round2(v)]);
export const years = (rows, dateOf, valOf = () => 1) => byKey(tally(rows.filter((r) => dateOf(r) && !isNaN(dateOf(r))), (r) => String(dateOf(r).getFullYear()), valOf)).map(([k, v]) => [k, round2(v)]);
export const top = (rows, keyOf, valOf = () => 1, n = 15) => byCount(tally(rows, keyOf, valOf)).slice(0, n).map(([k, v]) => [k, round2(v)]);
export const sum = (rows, f) => round2(rows.reduce((a, r) => a + (f(r) || 0), 0));
export const userError = (m) => { const e = new Error(m); e.userMessage = m; return e; };

let SQLp = null;
/** sql.js (SQLite in WebAssembly). In the browser vendor/sql-wasm.js is loaded by index.html. */
export async function sqlite(bytes) {
  if (!SQLp) SQLp = globalThis.initSqlJs({ locateFile: (f) => (globalThis.__sqlBase || 'vendor/') + f });
  const db = new (await SQLp).Database(bytes);
  return { db, q(sql, args) { const st = db.prepare(sql); if (args) st.bind(args); const out = []; while (st.step()) out.push(st.getAsObject()); st.free(); return out; }, tables() { return new Set(this.q("select name from sqlite_master where type='table'").map((r) => r.name)); }, close: () => db.close() };
}
export const isSqlite = (b) => b.length > 100 && String.fromCharCode(...b.subarray(0, 15)) === 'SQLite format 3';

/** OLE compound file -> { 'Storage/Stream': Uint8Array } */
export function cfb(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); if (dv.getUint32(0) !== 0xd0cf11e0) return null;
  const ss = 1 << dv.getUint16(30, true), ms = 1 << dv.getUint16(32, true), cut = dv.getUint32(56, true);
  const at = (s) => (s + 1) * ss; const fatS = [];
  for (let i = 0; i < 109; i++) { const s = dv.getInt32(76 + i * 4, true); if (s >= 0) fatS.push(s); }
  let d = dv.getInt32(68, true), guard = 0; while (d >= 0 && guard++ < 1e5) { for (let i = 0; i < ss / 4 - 1; i++) { const s = dv.getInt32(at(d) + i * 4, true); if (s >= 0) fatS.push(s); } d = dv.getInt32(at(d) + ss - 4, true); }
  const fat = []; for (const s of fatS) for (let i = 0; i < ss / 4; i++) fat.push(at(s) + i * 4 + 4 <= b.length ? dv.getInt32(at(s) + i * 4, true) : -1);
  const chain = (s, size) => { const parts = []; const seen = new Set(); while (s >= 0 && !seen.has(s)) { seen.add(s); parts.push(b.subarray(at(s), at(s) + ss)); s = fat[s] ?? -2; } const o = new Uint8Array(parts.reduce((a, x) => a + x.length, 0)); let p = 0; for (const x of parts) { o.set(x, p); p += x.length; } return size == null ? o : o.subarray(0, size); };
  const dir = chain(dv.getInt32(48, true)); const ddv = new DataView(dir.buffer, dir.byteOffset, dir.byteLength); const ents = [];
  for (let o = 0; o + 128 <= dir.length; o += 128) { const nl = ddv.getUint16(o + 64, true); let name = ''; for (let k = 0; k < nl / 2 - 1; k++) name += String.fromCharCode(ddv.getUint16(o + k * 2, true)); ents.push({ name, type: dir[o + 66], left: ddv.getInt32(o + 68, true), right: ddv.getInt32(o + 72, true), child: ddv.getInt32(o + 76, true), start: ddv.getInt32(o + 116, true), size: ddv.getUint32(o + 120, true) }); }
  const mini = ents[0].start >= 0 ? chain(ents[0].start, ents[0].size) : new Uint8Array(0); const mf = []; { const m = chain(dv.getInt32(60, true)); const mdv = new DataView(m.buffer, m.byteOffset, m.byteLength); for (let i = 0; i + 4 <= m.length; i += 4) mf.push(mdv.getInt32(i, true)); }
  const small = (s, size) => { const o = new Uint8Array(size); let p = 0; const seen = new Set(); while (s >= 0 && p < size && !seen.has(s)) { seen.add(s); const x = mini.subarray(s * ms, s * ms + Math.min(ms, size - p)); o.set(x, p); p += ms; s = mf[s] ?? -2; } return o; };
  const out = {}; const seen = new Set();
  const walk = (i, pre) => { if (i < 0 || !ents[i] || seen.has(i)) return; seen.add(i); const e = ents[i]; walk(e.left, pre); if (e.type === 1) walk(e.child, pre + e.name + '/'); else if (e.type === 2) out[pre + e.name] = e.size < cut ? small(e.start, e.size) : chain(e.start, e.size); walk(e.right, pre); };
  walk(ents[0].child, ''); return out;
}

// ---------- more ----------
/** Treat files such as .bear2bk or .xmind as zip files for expand(). */
export const asZip = (list, re) => list.map((it) => { const p = it.path || it.file.name; return re.test(p) ? { path: p + '.zip', file: it.file } : { path: p, file: it.file }; });
const BLOCK = new Set(['p', 'div', 'section', 'article', 'figure', 'header', 'footer', 'main', 'body', 'html', 'address', 'center', 'figcaption', 'dl', 'dt', 'dd']);
/** HTML text -> Markdown (headings, lists, links, pictures, quotes, code, tables). */
export function htmlMd(html) {
  const root = typeof html === 'string' ? parseXml(html, { html: true }) : html;
  const inl = (n) => (typeof n === 'string' ? n.replace(/\s+/g, ' ') : n.kids.map(one).join(''));
  const wrap = (n, m) => { const s = inl(n); const t = s.trim(); return t ? `${/^\s/.test(s) ? ' ' : ''}${m}${t}${m}${/\s$/.test(s) ? ' ' : ''}` : s; };
  const list = (n, ord, d) => '\n' + kids(n).filter((k) => k.name === 'li').map((li, i) => { const sub = li.kids.filter((k) => k.name === 'ul' || k.name === 'ol'); const own = { name: 'span', attrs: {}, kids: li.kids.filter((k) => !sub.includes(k)) }; return '  '.repeat(d) + (ord ? `${i + 1}. ` : '- ') + inl(own).trim().replace(/\n+/g, ' ') + sub.map((s) => list(s, s.name === 'ol', d + 1).replace(/\n$/, '')).join(''); }).join('\n') + '\n';
  function one(n) {
    if (typeof n === 'string') return n.replace(/\s+/g, ' ');
    switch (n.name) {
      case 'script': case 'style': case 'head': case 'title': return '';
      case 'br': return '\n'; case 'hr': return '\n\n---\n\n';
      case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6': return `\n\n${'#'.repeat(+n.name[1])} ${inl(n).trim()}\n\n`;
      case 'b': case 'strong': return wrap(n, '**'); case 'i': case 'em': return wrap(n, '*'); case 's': case 'del': return wrap(n, '~~');
      case 'code': return '`' + nodeText(n) + '`'; case 'pre': return '\n\n```\n' + nodeText(n).replace(/\n$/, '') + '\n```\n\n';
      case 'a': { const s = inl(n).trim(); return n.attrs.href && s ? (n.attrs.href === s ? s : `[${s}](${n.attrs.href})`) : s; }
      case 'img': return n.attrs.src ? `![${n.attrs.alt || ''}](${n.attrs.src})` : '';
      case 'ul': return list(n, false, 0) + '\n'; case 'ol': return list(n, true, 0) + '\n';
      case 'blockquote': return '\n\n' + tidy(inl(n)).split('\n').map((l) => '> ' + l).join('\n') + '\n\n';
      case 'table': { const rows = []; const walk = (x) => kids(x).forEach((k) => (k.name === 'tr' ? rows.push(kids(k).map((c) => inl(c).trim().replace(/\s*\n\s*/g, ' ').replace(/\|/g, '\\|'))) : walk(k))); walk(n); if (!rows.length) return ''; const w = Math.max(...rows.map((r) => r.length)); const line = (r) => '| ' + Array.from({ length: w }, (_, i) => r[i] || '').join(' | ') + ' |'; return `\n\n${line(rows[0])}\n|${' --- |'.repeat(w)}\n${rows.slice(1).map(line).join('\n')}\n\n`; }
      default: return BLOCK.has(n.name) ? `\n\n${inl(n)}\n\n` : inl(n);
    }
  }
  return tidy(root.kids.map(one).join(''));
}
const tidy = (s) => s.replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+(?=[^\s-\d])/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
/** Remove scripts, event handlers and frames from HTML that will be shown or saved. */
export function safeHtml(html) {
  const bad = new Set(['script', 'iframe', 'object', 'embed', 'link', 'meta', 'base', 'form']);
  const clean = (n) => { n.kids = n.kids.filter((k) => typeof k === 'string' || !bad.has(k.name)); for (const k of n.kids) if (typeof k !== 'string') { for (const a of Object.keys(k.attrs)) if (/^on/i.test(a) || /^\s*javascript:/i.test(k.attrs[a])) delete k.attrs[a]; clean(k); } return n; };
  return ser(clean(parseXml(html, { html: true })));
}
const V = new Set(['br', 'img', 'hr', 'input', 'col', 'wbr', 'source']);
const ser = (n) => (typeof n === 'string' ? escHtml(n) : n.name === '#root' ? n.kids.map(ser).join('') : `<${n.name}${Object.entries(n.attrs).map(([k, v]) => ` ${k}="${escHtml(v)}"`).join('')}>${V.has(n.name) ? '' : (n.name === 'style' ? n.kids.join('') : n.kids.map(ser).join('')) + `</${n.name}>`}`);
export const TYPE = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', bmp: 'image/bmp', pdf: 'application/pdf', html: 'text/html', txt: 'text/plain', md: 'text/plain', csv: 'text/csv', json: 'application/json', xml: 'application/xml', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', mp4: 'video/mp4', mov: 'video/quicktime' };
export const typeOf = (name, b) => TYPE[(String(name).match(/\.([^./]+)$/) || [, ''])[1].toLowerCase()] || (b ? sniffType(b) : 'application/octet-stream');
export const asFile = (name, data, o = {}) => ({ name, data, size: data.length, type: typeOf(name, data), ...o });
export const dataUrl = (type, b) => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return `data:${type};base64,${btoa(s)}`; };
export const filesSec = (title, files, o = {}) => (files.length ? { kind: 'files', title, files, ...o } : null);
export const overview = (title, tiles, charts = [], lists = [], o = {}) => ({ kind: 'overview', title, tiles, charts: charts.filter((c) => c && c.data.length), lists: lists.filter((c) => c && c.rows.length), ...o });

/** Outline tree -> SVG drawn left to right. node: { title, kids, color } */
export function treeSvg(root) {
  const LH = 26, GAP = 46; let y = 0; const nodes = [], lines = []; const w = (s) => Math.min(300, 16 + [...s].reduce((a, c) => a + (c.charCodeAt(0) > 0x2e7f ? 13 : 7.2), 0));
  const cut = (s) => { s = String(s || '').replace(/\s+/g, ' '); let o = ''; for (const c of s) { if (w(o + c) >= 292) return o + '…'; o += c; } return o; };
  const COL = ['#2563eb', '#16a34a', '#d97706', '#9333ea', '#dc2626', '#0891b2', '#be185d', '#4d7c0f'];
  const place = (n, x, d, c) => { const t = cut(n.title); const nw = w(t); const ks = (n.kids || []); let my; if (!ks.length) { my = y + LH / 2; y += LH + 6; } else { const ys = ks.map((k, i) => place(k, x + nw + GAP, d + 1, d === 0 ? COL[i % COL.length] : c)); my = (ys[0] + ys[ys.length - 1]) / 2; ks.forEach((k, i) => lines.push(`<path d="M${x + nw} ${my} C${x + nw + GAP / 2} ${my} ${x + nw + GAP / 2} ${ys[i]} ${x + nw + GAP} ${ys[i]}" fill="none" stroke="${d === 0 ? COL[i % COL.length] : c}" stroke-width="1.6"/>`)); } nodes.push({ x, y: my, w: nw, t, d, c, note: n.note }); return my; };
  place(root, 10, 0, '#1f2937'); const W = Math.max(...nodes.map((n) => n.x + n.w)) + 14, H = Math.max(60, y + 10);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${Math.ceil(W)} ${Math.ceil(H)}" width="${Math.ceil(W)}" height="${Math.ceil(H)}" font-family="Segoe UI, Yu Gothic UI, sans-serif" font-size="13"><rect width="100%" height="100%" fill="#ffffff"/>${lines.join('')}${nodes.map((n) => `<g><rect x="${n.x}" y="${n.y - 12}" width="${n.w}" height="24" rx="7" fill="${n.d === 0 ? '#1f2937' : '#ffffff'}" stroke="${n.c || '#1f2937'}" stroke-width="1.4"/><text x="${n.x + 8}" y="${n.y + 4.5}" fill="${n.d === 0 ? '#ffffff' : '#1d2129'}">${escHtml(n.t)}</text>${n.note ? `<title>${escHtml(n.note)}</title>` : ''}</g>`).join('')}</svg>`;
}
/** A section that shows drawings (SVG text) with a chooser. pics: [{ title, svg }] */
export const svgSec = (title, pics, L, o = {}) => ({ kind: 'custom', title, pics, render(box, ctx, st) {
  const { el } = ctx; st.i ||= 0; const view = el('div', { class: 'dv-scroll', style: 'background:#fff' });
  const draw = () => { view.innerHTML = pics[st.i].svg; };
  box.append(el('div', { class: 'dv-top' }, pics.length > 1 ? el('select', { class: 'dv-in', onchange: (e) => { st.i = +e.target.value; draw(); } }, ...pics.map((p, i) => el('option', { value: i, selected: i === st.i }, p.title))) : '', el('span', { class: 'sep' }), ctx.saveBtn([[L('This picture as SVG (.svg)', 'この図を SVG で（.svg）'), '', () => ctx.save(pics[st.i].title + '.svg', pics[st.i].svg, 'image/svg+xml')], [L('This picture as PNG (.png)', 'この図を PNG で（.png）'), '', () => svgPng(pics[st.i].svg).then((b) => ctx.save(pics[st.i].title + '.png', b))], [L('Every picture as SVG (.zip)', 'すべての図を SVG で（.zip）'), '', ctx.lock(() => ctx.zipSave(title + '.zip', pics.map((p) => [p.title + '.svg', p.svg]))), !ctx.full()]])), view); draw();
}, ...o });
async function svgPng(svg) { const im = new Image(); im.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); await im.decode(); const k = Math.min(2, 8000 / Math.max(im.width, im.height, 1)); const c = document.createElement('canvas'); c.width = im.width * k; c.height = im.height * k; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return new Promise((r) => c.toBlob(r, 'image/png')); }
/** Text -> base64 (UTF-8), without scripts (for SVG pictures shown as images). */
export const b64Clean = (s) => { const b = new TextEncoder().encode(String(s).replace(/<script[\s\S]*?<\/script>/gi, '')); let o = ''; for (let i = 0; i < b.length; i += 0x8000) o += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(o); };
/** Netscape bookmarks file from a tree: { title, url, date } or { title, kids } */
export const bookmarksHtml = (tree) => { const e = escHtml; const f = (n, i) => { const p = '    '.repeat(i); return n.kids ? `${p}<DT><H3>${e(n.title)}</H3>\n${p}<DL><p>\n${n.kids.map((k) => f(k, i + 1)).join('')}${p}</DL><p>\n` : `${p}<DT><A HREF="${e(n.url)}"${n.date ? ` ADD_DATE="${Math.floor(+n.date / 1000)}"` : ''}${n.tags?.length ? ` TAGS="${e(n.tags.join(','))}"` : ''}>${e(n.title || n.url)}</A>\n`; }; return `<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n${tree.map((k) => f(k, 1)).join('')}</DL><p>\n`; };
export const front = (o) => `---\n${Object.entries(o).filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length)).map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.map((x) => JSON.stringify(x)).join(', ')}]` : typeof v === 'string' && !/^\d{4}-\d\d-\d\dT/.test(v) ? JSON.stringify(v) : v}`).join('\n')}\n---\n\n`;
export const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
export const hourChart = (title, dates) => { const a = Array(24).fill(0); for (const d of dates) if (d && !isNaN(d)) a[d.getHours()]++; return { title, data: a.map((v, i) => [String(i), v]) }; };
/** Clean SVG text: no scripts, handlers, foreign frames; pictures replaced through pic(href) -> data URL or ''. */
export function safeSvg(t, pic) {
  const root = kids(parseXml(t)).find((k) => /(^|:)svg$/i.test(k.name)); if (!root) return ''; const bad = /^(script|iframe|object|embed|foreignobject|audio|video)$/i;
  const w = (n) => { if (typeof n === 'string') return escHtml(n); const nm = n.name.replace(/^svg:/, ''); if (bad.test(nm.replace(/^.*:/, ''))) return ''; if (/:/.test(nm)) return ''; const at = []; for (let [k, v] of Object.entries(n.attrs)) { if (/^on/i.test(k) || /javascript:/i.test(v)) continue; if (/^(xlink:)?href$/.test(k) && nm === 'image') { v = /^data:/.test(v) ? v : pic ? pic(v) : ''; if (!v) continue; k = 'href'; } else if (/:/.test(k) && !/^(xml:space|xlink:href|xmlns:xlink)$/.test(k)) continue; at.push(`${k}="${escHtml(v)}"`); } return `<${nm}${at.length ? ' ' + at.join(' ') : ''}>${n.kids.map(w).join('')}</${nm}>`; };
  if (!root.attrs.xmlns) root.attrs.xmlns = 'http://www.w3.org/2000/svg'; root.attrs['xmlns:xlink'] = 'http://www.w3.org/1999/xlink'; return w(root);
}
/** Show drawings through <img>, so nothing inside them can run. */
export const imgSec = (title, pics, L, o = {}) => { const s = svgSec(title, pics, L, o); return { ...s, render(box, ctx, st) { const { el } = ctx; st.i ||= 0; const im = el('img', { style: 'max-width:100%;height:auto;display:block;margin:0 auto;background:#fff;border:1px solid var(--line);border-radius:8px' }); const cap = el('span', { class: 'small', style: 'color:var(--muted)' }); const draw = () => { im.src = pics[st.i].url || 'data:image/svg+xml;base64,' + b64Clean(pics[st.i].svg); im.alt = pics[st.i].title; cap.textContent = `${st.i + 1} / ${pics.length}`; if (sel) sel.value = st.i; }; const go = (d) => { st.i = Math.max(0, Math.min(pics.length - 1, st.i + d)); draw(); }; const sel = pics.length > 1 ? el('select', { class: 'dv-in', onchange: (e) => { st.i = +e.target.value; draw(); } }, ...pics.map((p, i) => el('option', { value: i }, p.title))) : null;
  box.append(el('div', { class: 'dv-top' }, sel || '', ...(sel ? [el('button', { class: 'btn', onclick: () => go(-1) }, '←'), el('button', { class: 'btn', onclick: () => go(1) }, '→')] : []), cap, el('span', { class: 'sep' }), ctx.saveBtn([[L('This page as PNG (.png)', 'このページを PNG で（.png）'), '', () => svgPng(pics[st.i].svg).then((b) => ctx.save(pics[st.i].title + '.png', b))], [L('This page as SVG (.svg)', 'このページを SVG で（.svg）'), '', () => ctx.save(pics[st.i].title + '.svg', pics[st.i].svg, 'image/svg+xml')], [L('Every page as PNG (.zip)', 'すべてのページを PNG で（.zip）'), '', ctx.lock(async () => { const out = []; for (let i = 0; i < pics.length; i++) out.push([`${String(i + 1).padStart(3, '0')} ${pics[i].title}.png`, new Uint8Array(await (await svgPng(pics[i].svg)).arrayBuffer())]); ctx.zipSave(title + '.zip', out); }), !ctx.full()], [L('Every page in one web page to print (.html)', 'すべてのページを印刷用の 1 つの Web ページに（.html）'), '', ctx.lock(() => ctx.save(title + '.html', `<!doctype html><html><head><meta charset="utf-8"><title>${escHtml(title)}</title><style>body{margin:0}img{display:block;max-width:100%;max-height:98vh;margin:0 auto;page-break-after:always}</style></head><body>${pics.map((p) => `<img alt="${escHtml(p.title)}" src="data:image/svg+xml;base64,${b64Clean(p.svg)}">`).join('\n')}</body></html>`)), !ctx.full()]])), im); draw(); } }; };

/** Markdown for the screen: pictures that are inside the export are shown, links to other files of the export become plain words. find(path) -> { type, data } or null. */
export function mdView(md, find) { const pics = []; const t = String(md ?? '').replace(/(!?)\[([^\]\n]*)\]\((?!https?:|mailto:|att:)<?([^)\n]*?)>?(?:\s+"[^"\n]*")?\)/g, (m, im, a, p) => { let q = p; try { q = decodeURIComponent(p); } catch (e) { /* keep */ } if (!im) return a ? `**${a}**` : m; const f = find && find(q); if (!f || !/^image\/(png|jpeg|gif|webp|bmp)$/.test(f.type || '')) return `*[${a || q.split('/').pop()}]*`; pics.push(`<img src="${dataUrl(f.type, f.data)}" alt="">`); return `\uE000${pics.length - 1}\uE001`; }); return mdToHtml(t).html.replace(/\uE000(\d+)\uE001/g, (m, i) => pics[+i]); }
