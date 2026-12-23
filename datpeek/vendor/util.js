// Pure helpers shared by the 12/23 Store apps (no DOM, so the parsers can be tested in Node).
// CSV, text decoding, a tolerant XML/HTML reader, tar, binary plist, CBOR, DER, dates and number formats.
import { unzipSync, gunzipSync, inflateSync, unzlibSync } from './fflate.js';

export const td = (b, enc = 'utf-8') => { try { return new TextDecoder(enc).decode(b); } catch (e) { return new TextDecoder('utf-8').decode(b); } };
export const te = (s) => new TextEncoder().encode(s);

/** Decode text: BOM-aware UTF-8 / UTF-16, falling back to a legacy code page (Shift_JIS for Japanese Windows, else windows-1252). */
export function decodeText(b, fallback) {
  if (b[0] === 0xef && b[1] === 0xbb && b[2] === 0xbf) return td(b.subarray(3));
  if (b[0] === 0xff && b[1] === 0xfe) return td(b.subarray(2), 'utf-16le');
  if (b[0] === 0xfe && b[1] === 0xff) return td(b.subarray(2), 'utf-16be');
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) {}
  if (fallback) return td(b, fallback);
  const sj = td(b, 'shift_jis'); const bad = (sj.match(/\ufffd/g) || []).length;
  return bad === 0 && /[\u3040-\u30ff\u4e00-\u9fff]/.test(sj) ? sj : td(b, 'windows-1252');
}

/** Parse CSV / TSV text into rows (quotes, commas and new lines inside quotes). */
export function parseCsv(text, delim) {
  text = String(text).replace(/^\ufeff/, '');
  if (!delim) { const first = text.slice(0, 2000).split(/\r?\n/)[0] || ''; delim = (first.match(/\t/g) || []).length > (first.match(/,/g) || []).length ? '\t' : (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ','; }
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"' && cell === '') q = true;
    else if (c === delim) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => String(c).trim()));
}

/** CSV rows -> objects. `findHeader` picks the first row that contains the wanted column (some exports have notes on top). */
export function csvObjects(text, findHeader) {
  const rows = parseCsv(text);
  let h = 0;
  if (findHeader) { const want = [].concat(findHeader).map(norm); const i = rows.findIndex((r) => r.some((c) => want.includes(norm(c)))); if (i >= 0) h = i; }
  const head = (rows[h] || []).map((c) => String(c).trim());
  return { head, rows: rows.slice(h + 1).map((r) => { const o = {}; head.forEach((k, i) => { o[k] = r[i] ?? ''; }); return o; }) };
}
export const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]+/g, '');
/** Pick a value from an object by the first matching column name (loose: case, spaces and signs ignored). */
export function pick(o, ...names) {
  const keys = Object.keys(o); const nk = keys.map(norm);
  for (const n of names) { const i = nk.indexOf(norm(n)); if (i >= 0 && o[keys[i]] !== '' && o[keys[i]] != null) return o[keys[i]]; }
  return '';
}

export function toCsv(rows) {
  const q = (v) => { const s = v == null ? '' : String(v); return /[",\r\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  return '\ufeff' + rows.map((r) => r.map(q).join(',')).join('\r\n') + '\r\n';
}

/** A number from text like "$1,234.50", "1.234,50 €", "(12.00)", "-12" or "¥1,200". */
export function money(s) {
  if (typeof s === 'number') return s;
  let t = String(s ?? '').trim(); if (!t) return 0;
  let neg = /^\(.*\)$/.test(t) || /^-|-\s*$|^[^\d]*-/.test(t) || /\u2212/.test(t);
  t = t.replace(/[^\d.,]/g, '');
  if (/,\d{1,2}$/.test(t) && !/\.\d{1,2}$/.test(t)) t = t.replace(/\./g, '').replace(',', '.'); else t = t.replace(/,/g, '');
  const v = parseFloat(t); return isNaN(v) ? 0 : neg ? -v : v;
}
export const round2 = (v) => Math.round(v * 100) / 100;

export const pad = (n, w = 2) => String(n).padStart(w, '0');
/** Date -> "YYYY-MM-DD" (local) */
export const ymd = (d) => (d && !isNaN(d) ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : '');
export const ymdhm = (d) => (d && !isNaN(d) ? `${ymd(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}` : '');
export const ym = (d) => (d && !isNaN(d) ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}` : '');
/** Loose date reading: ISO, "YYYY-MM-DD HH:MM:SS UTC", unix seconds/ms, "MM/DD/YYYY", "DD.MM.YYYY", "2024年1月2日". */
export function parseDate(s) {
  if (s instanceof Date) return s;
  if (s == null || s === '') return null;
  if (typeof s === 'number') return new Date(s < 1e11 ? s * 1000 : s);
  let t = String(s).trim();
  if (/^\d{9,13}$/.test(t)) { const n = +t; return new Date(n < 1e11 ? n * 1000 : n); }
  let m = t.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?\s*(Z|UTC|GMT|[+-]\d{2}:?\d{2})?/i);
  if (m) {
    const [, y, mo, d, h = 0, mi = 0, se = 0, z] = m;
    if (z) { let off = 0; if (/^[+-]/.test(z)) { const zz = z.replace(':', ''); off = (+zz.slice(1, 3) * 60 + +zz.slice(3, 5)) * (zz[0] === '-' ? -1 : 1); } return new Date(Date.UTC(+y, mo - 1, +d, +h, +mi, +se) - off * 60000); }
    return new Date(+y, mo - 1, +d, +h, +mi, +se);
  }
  m = t.match(/^(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日(?:[^\d]*(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?)?/);
  if (m) {
    let [, a, b, y, h = 0, mi = 0, se = 0, ap] = m; y = +y; if (y < 100) y += 2000; h = +h;
    if (ap) { if (/p/i.test(ap) && h < 12) h += 12; if (/a/i.test(ap) && h === 12) h = 0; }
    const dot = t.includes('.'); // 31.12.2024 is day first
    let mo = +a, d = +b; if (dot || mo > 12) { mo = +b; d = +a; }
    return new Date(y, mo - 1, d, h, +mi, +se);
  }
  const d = new Date(t.replace(/ at /, ' ').replace(/\bUTC\b/, 'Z'));
  return isNaN(d) ? null : d;
}

/** "01:02:03" or "1:02" -> seconds */
export function hms(s) { const p = String(s || '').trim().split(':').map(Number); if (p.some(isNaN)) return 0; return p.reduce((a, v) => a * 60 + v, 0); }
export const hours = (sec) => Math.round(sec / 360) / 10;

/** Count into a map and return [[key, count]] sorted by count (or by key). */
export function tally(arr, keyFn, valFn = () => 1) { const m = new Map(); for (const x of arr) { const k = keyFn(x); if (k == null || k === '') continue; m.set(k, (m.get(k) || 0) + valFn(x)); } return [...m.entries()]; }
export const byCount = (pairs) => pairs.sort((a, b) => b[1] - a[1]);
export const byKey = (pairs) => pairs.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

export const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Strip tags from HTML (for search and plain text). */
export function htmlText(h) { return String(h ?? '').replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|li|h\d|tr)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&').replace(/\n{3,}/g, '\n\n').trim(); }

// ---------- files ----------
/** A file-like object over bytes (used for files inside zip / tar). */
export function memFile(name, bytes, date) {
  return { name: name.split('/').pop(), size: bytes.length, lastModified: date ? +date : 0, _b: bytes,
    async arrayBuffer() { return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength); },
    async bytes() { return bytes; }, async text() { return decodeText(bytes); }, slice(a, b) { return memFile(name, bytes.subarray(a, b)); } };
}
export async function bytesOf(f) { if (f._b) return f._b; return new Uint8Array(await f.arrayBuffer()); }
export async function textOf(f, fallback) { return decodeText(await bytesOf(f), fallback); }

/** Expand .zip files (also zips inside zips, one level) into {path, file}. `keep(path)` decides which inner files are kept. */
export async function expand(list, keep = () => true, { nested = true } = {}) {
  const out = [];
  for (const it of list) {
    const p = it.path || it.file.name;
    if (/\.zip$/i.test(p)) {
      let z; try { z = unzipSync(await bytesOf(it.file)); } catch (e) { const er = new Error('zip'); er.userMessage = 'This zip file could not be opened (it may be damaged or still downloading): ' + p.split('/').pop(); throw er; }
      for (const [n, b] of Object.entries(z)) {
        if (n.endsWith('/') || /(^|\/)__MACOSX\//.test(n)) continue;
        if (nested && /\.zip$/i.test(n)) { out.push(...await expand([{ path: p + '/' + n, file: memFile(n, b) }], keep, { nested: false })); continue; }
        if (keep(n)) out.push({ path: p.replace(/\.zip$/i, '') + '/' + n, file: memFile(n, b) });
      }
    } else if (keep(p)) out.push(it);
  }
  return out;
}
export const gunzip = (b) => gunzipSync(b);
export const inflate = (b) => inflateSync(b);
export const unzlib = (b) => unzlibSync(b);
export const base = (p) => String(p).split('/').pop();
export const ext = (p) => (String(p).match(/\.([^./]+)$/) || [, ''])[1].toLowerCase();

/** Read a tar archive (ustar / GNU long names / pax path) -> [{path, data, mtime}] */
export function untar(b) {
  const out = []; let i = 0, longName = null, paxPath = null;
  const str = (o, n) => { let e = o; while (e < o + n && b[e]) e++; return td(b.subarray(o, e)); };
  while (i + 512 <= b.length) {
    if (b.subarray(i, i + 512).every((x) => x === 0)) break;
    let name = str(i, 100); const size = parseInt(str(i + 124, 12).trim() || '0', 8) || 0; const type = String.fromCharCode(b[i + 156] || 48);
    const prefix = str(i + 345, 155); if (prefix && str(i + 257, 6).startsWith('ustar')) name = prefix + '/' + name;
    const mtime = parseInt(str(i + 136, 12).trim() || '0', 8) || 0;
    const data = b.subarray(i + 512, i + 512 + size);
    if (type === 'L') longName = str(i + 512, size);
    else if (type === 'x') { const m = td(data).match(/\d+ path=([^\n]*)\n/); if (m) paxPath = m[1]; }
    else if (type === '0' || type === '\0' || type === '7') { out.push({ path: paxPath || longName || name, data, mtime: mtime ? new Date(mtime * 1000) : null }); longName = paxPath = null; }
    else { longName = paxPath = null; }
    i += 512 + Math.ceil(size / 512) * 512;
  }
  return out;
}

// ---------- XML / HTML ----------
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0' };
export const unent = (s) => String(s).replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()] ?? m);
const VOID = new Set(['br', 'img', 'hr', 'meta', 'link', 'input', 'col', 'area', 'base', 'wbr', 'source', 'param']);
/** A tolerant XML / HTML reader -> { name, attrs, kids:[node|string] }. Namespaces are kept in the name ("gx:Track"); `local(n)` drops them. */
export function parseXml(text, { html = false } = {}) {
  const root = { name: '#root', attrs: {}, kids: [] }; const stack = [root]; let i = 0; const s = String(text);
  const top = () => stack[stack.length - 1];
  while (i < s.length) {
    const lt = s.indexOf('<', i);
    if (lt < 0) { const t = s.slice(i); if (t.trim()) top().kids.push(unent(t)); break; }
    if (lt > i) { const t = s.slice(i, lt); if (t.trim() || top().kids.length) top().kids.push(unent(t)); }
    if (s.startsWith('<!--', lt)) { const e = s.indexOf('-->', lt + 4); i = e < 0 ? s.length : e + 3; continue; }
    if (s.startsWith('<![CDATA[', lt)) { const e = s.indexOf(']]>', lt); top().kids.push(s.slice(lt + 9, e < 0 ? s.length : e)); i = e < 0 ? s.length : e + 3; continue; }
    if (s[lt + 1] === '?' || s[lt + 1] === '!') { const e = s.indexOf('>', lt); i = e < 0 ? s.length : e + 1; continue; }
    const gt = findTagEnd(s, lt); if (gt < 0) break;
    const raw = s.slice(lt + 1, gt);
    if (raw[0] === '/') {
      const nm = raw.slice(1).trim(); const lnm = html ? nm.toLowerCase() : nm;
      for (let k = stack.length - 1; k > 0; k--) if (stack[k].name === lnm) { stack.length = k; break; }
      i = gt + 1; continue;
    }
    const self = raw.endsWith('/'); const m = raw.match(/^([^\s/>]+)/); if (!m) { i = gt + 1; continue; }
    let name = m[1]; if (html) name = name.toLowerCase();
    const attrs = {}; const ar = /([^\s=/]+)\s*(?:=\s*("[^"]*"|'[^']*'|[^\s>]+))?/g; ar.lastIndex = m[1].length; let a;
    const body = self ? raw.slice(0, -1) : raw;
    while ((a = ar.exec(body))) { let v = a[2] ?? ''; if (/^["']/.test(v)) v = v.slice(1, -1); attrs[html ? a[1].toLowerCase() : a[1]] = unent(v); }
    const node = { name, attrs, kids: [] }; top().kids.push(node);
    i = gt + 1;
    if (html && (name === 'script' || name === 'style')) { const e = s.toLowerCase().indexOf('</' + name, i); node.kids.push(s.slice(i, e < 0 ? s.length : e)); i = e < 0 ? s.length : s.indexOf('>', e) + 1; continue; }
    if (!self && !(html && VOID.has(name))) stack.push(node);
  }
  return root;
}
function findTagEnd(s, i) { let q = null; for (let k = i + 1; k < s.length; k++) { const c = s[k]; if (q) { if (c === q) q = null; } else if (c === '"' || c === "'") q = c; else if (c === '>') return k; } return -1; }
export const local = (n) => String(n).replace(/^.*:/, '');
/** All descendants with this (local) name. */
export function all(node, name, out = []) { for (const k of node.kids || []) if (typeof k !== 'string') { if (!name || local(k.name) === name || k.name === name) out.push(k); all(k, name, out); } return out; }
export function first(node, name) { for (const k of node.kids || []) if (typeof k !== 'string') { if (local(k.name) === name || k.name === name) return k; const f = first(k, name); if (f) return f; } return null; }
export const kids = (node, name) => (node?.kids || []).filter((k) => typeof k !== 'string' && (!name || local(k.name) === name || k.name === name));
export function text(node) { if (!node) return ''; if (typeof node === 'string') return node; return node.kids.map(text).join(''); }
export const childText = (node, name) => text(node && first(node, name)).trim();
/** Serialize a node back to (X)HTML. */
export function toHtml(node) {
  if (typeof node === 'string') return escHtml(node);
  if (node.name === '#root') return node.kids.map(toHtml).join('');
  const at = Object.entries(node.attrs).map(([k, v]) => ` ${k}="${escHtml(v)}"`).join('');
  if (VOID.has(node.name)) return `<${node.name}${at}>`;
  return `<${node.name}${at}>${node.kids.map(toHtml).join('')}</${node.name}>`;
}

// ---------- property lists ----------
/** Read an XML or binary property list -> JS value (Date for dates, Uint8Array for data). */
export function plist(b) {
  if (td(b.subarray(0, 8)) === 'bplist00') return bplist(b);
  const doc = parseXml(decodeText(b)); const p = first(doc, 'plist'); const v = p ? kids(p)[0] : kids(doc)[0];
  return v ? xmlVal(v) : null;
}
function xmlVal(n) {
  switch (n.name) {
    case 'dict': { const o = {}; const ks = kids(n); for (let i = 0; i + 1 < ks.length; i += 2) o[text(ks[i])] = xmlVal(ks[i + 1]); return o; }
    case 'array': return kids(n).map(xmlVal);
    case 'string': return text(n);
    case 'integer': return Number(text(n));
    case 'real': return parseFloat(text(n));
    case 'true': return true; case 'false': return false;
    case 'date': return new Date(text(n));
    case 'data': return b64(text(n).replace(/\s+/g, ''));
    default: return text(n);
  }
}
export function b64(s) { const bin = typeof atob === 'function' ? atob(s) : Buffer.from(s, 'base64').toString('binary'); const o = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i); return o; }
export function toB64(b) { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64'); }
function bplist(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); const n = b.length;
  const offSize = b[n - 26], refSize = b[n - 25];
  const num = (o, sz) => { let v = 0; for (let k = 0; k < sz; k++) v = v * 256 + b[o + k]; return v; };
  const count = num(n - 24, 8), top = num(n - 16, 8), table = num(n - 8, 8);
  if (!count || table + count * offSize > n) throw new Error('Not a valid binary property list');
  const offs = (i) => num(table + i * offSize, offSize);
  const seen = new Set();
  const obj = (i) => {
    if (seen.has(i)) return null; seen.add(i);
    try { return read(offs(i)); } finally { seen.delete(i); }
  };
  const len = (o, info) => { if (info < 15) return [info, o + 1]; const t = b[o + 1]; const sz = 1 << (t & 15); return [num(o + 2, sz), o + 2 + sz]; };
  function read(o) {
    const m = b[o], hi = m >> 4, lo = m & 15;
    switch (hi) {
      case 0: return lo === 8 ? false : lo === 9 ? true : null;
      case 1: { const sz = 1 << lo; if (sz === 8) return Number(dv.getBigInt64(o + 1)); return num(o + 1, sz); }
      case 2: return lo === 2 ? dv.getFloat32(o + 1) : dv.getFloat64(o + 1);
      case 3: return new Date(Date.UTC(2001, 0, 1) + dv.getFloat64(o + 1) * 1000);
      case 4: { const [l, s] = len(o, lo); return b.slice(s, s + l); }
      case 5: { const [l, s] = len(o, lo); return td(b.subarray(s, s + l), 'latin1'); }
      case 6: { const [l, s] = len(o, lo); let r = ''; for (let k = 0; k < l; k++) r += String.fromCharCode(dv.getUint16(s + k * 2)); return r; }
      case 8: return { UID: num(o + 1, lo + 1) };
      case 10: { const [l, s] = len(o, lo); const a = []; for (let k = 0; k < l; k++) a.push(obj(num(s + k * refSize, refSize))); return a; }
      case 13: { const [l, s] = len(o, lo); const r = {}; for (let k = 0; k < l; k++) r[obj(num(s + k * refSize, refSize))] = obj(num(s + (l + k) * refSize, refSize)); return r; }
      default: return null;
    }
  }
  return obj(top);
}
/** JS value -> XML property list text */
export function plistXml(v) {
  const e = escHtml; const ind = (d) => '\t'.repeat(d);
  const w = (x, d) => {
    if (x === null || x === undefined) return `${ind(d)}<string></string>`;
    if (x === true || x === false) return `${ind(d)}<${x}/>`;
    if (typeof x === 'number') return Number.isInteger(x) ? `${ind(d)}<integer>${x}</integer>` : `${ind(d)}<real>${x}</real>`;
    if (x instanceof Date) return `${ind(d)}<date>${isNaN(x) ? '' : x.toISOString().replace(/\.\d+Z$/, 'Z')}</date>`;
    if (x instanceof Uint8Array) return `${ind(d)}<data>${toB64(x)}</data>`;
    if (Array.isArray(x)) return x.length ? `${ind(d)}<array>\n${x.map((y) => w(y, d + 1)).join('\n')}\n${ind(d)}</array>` : `${ind(d)}<array/>`;
    if (typeof x === 'object') { if ('UID' in x && Object.keys(x).length === 1) return `${ind(d)}<dict><key>CF$UID</key><integer>${x.UID}</integer></dict>`; const ks = Object.keys(x); return ks.length ? `${ind(d)}<dict>\n${ks.map((k) => `${ind(d + 1)}<key>${e(k)}</key>\n${w(x[k], d + 1)}`).join('\n')}\n${ind(d)}</dict>` : `${ind(d)}<dict/>`; }
    return `${ind(d)}<string>${e(x)}</string>`;
  };
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n${w(v, 0)}\n</plist>\n`;
}
/** JS value -> JSON-friendly value (dates as ISO text, data as base64 text) */
export function plainJson(v) {
  if (v instanceof Date) return isNaN(v) ? null : v.toISOString();
  if (v instanceof Uint8Array) return { base64: toB64(v) };
  if (Array.isArray(v)) return v.map(plainJson);
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = plainJson(x); return o; }
  return v;
}

// ---------- CBOR (for Bluesky CAR files) ----------
export function cbor(b, start = 0) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); let p = start;
  const arg = (ai) => { if (ai < 24) return ai; if (ai === 24) return b[p++]; if (ai === 25) { const v = dv.getUint16(p); p += 2; return v; } if (ai === 26) { const v = dv.getUint32(p); p += 4; return v; } if (ai === 27) { const v = Number(dv.getBigUint64(p)); p += 8; return v; } return -1; };
  function item() {
    const ib = b[p++]; const mt = ib >> 5, ai = ib & 31;
    if (mt === 7) { if (ai === 20) return false; if (ai === 21) return true; if (ai === 22 || ai === 23) return null; if (ai === 25) { p += 2; return 0; } if (ai === 26) { const v = dv.getFloat32(p); p += 4; return v; } if (ai === 27) { const v = dv.getFloat64(p); p += 8; return v; } return null; }
    const n = arg(ai);
    switch (mt) {
      case 0: return n; case 1: return -1 - n;
      case 2: { const v = b.slice(p, p + n); p += n; return v; }
      case 3: { const v = td(b.subarray(p, p + n)); p += n; return v; }
      case 4: { const a = []; for (let k = 0; k < n; k++) a.push(item()); return a; }
      case 5: { const o = {}; for (let k = 0; k < n; k++) { const key = item(); o[key] = item(); } return o; }
      case 6: { const v = item(); return n === 42 ? { $link: cidString(v.subarray(1)) } : v; }
    }
    return null;
  }
  const value = item(); return { value, end: p };
}
const B32 = 'abcdefghijklmnopqrstuvwxyz234567';
export function cidString(bytes) { let bits = 0, val = 0, out = 'b'; for (const x of bytes) { val = (val << 8) | x; bits += 8; while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } } if (bits > 0) out += B32[(val << (5 - bits)) & 31]; return out; }
export function varint(b, p) { let v = 0, s = 0, x; do { x = b[p++]; v += (x & 0x7f) * 2 ** s; s += 7; } while (x & 0x80); return [v, p]; }

// ---------- DER / BER (for .p7m) ----------
/** -> { tag, cls, cons, start, hdr, len, end, kids? } ; handles indefinite lengths. */
export function der(b, p = 0, end = b.length) {
  const out = [];
  while (p < end) {
    if (b[p] === 0 && b[p + 1] === 0) { out.push({ eoc: true, start: p, end: p + 2 }); p += 2; continue; }
    const start = p; let t = b[p++]; const cls = t >> 6, cons = !!(t & 32); let tag = t & 31;
    if (tag === 31) { tag = 0; let x; do { x = b[p++]; tag = tag * 128 + (x & 127); } while (x & 128); }
    let len = b[p++]; let indef = false;
    if (len === 0x80) indef = true; else if (len & 0x80) { const n = len & 127; len = 0; for (let k = 0; k < n; k++) len = len * 256 + b[p++]; }
    const node = { tag, cls, cons, start, hdr: p - start };
    if (indef) { const kids = der(b, p, end); const eoc = kids.findIndex((k) => k.eoc); node.kids = eoc >= 0 ? kids.slice(0, eoc) : kids; node.end = eoc >= 0 ? kids[eoc].end : end; node.len = node.end - p - 2; node.indef = true; }
    else { node.len = len; node.end = p + len; if (cons) node.kids = der(b, p, p + len).filter((k) => !k.eoc); }
    if (node.end > end || node.end <= start) throw new Error('Damaged signature data');
    out.push(node); p = node.end;
    if (indef) { /* already consumed */ }
  }
  return out;
}
export const derBytes = (b, n) => b.subarray(n.start + n.hdr, n.indef ? n.end - 2 : n.end);
export function oid(b, n) { const x = derBytes(b, n); const parts = [Math.floor(x[0] / 40), x[0] % 40]; let v = 0; for (let k = 1; k < x.length; k++) { v = v * 128 + (x[k] & 127); if (!(x[k] & 128)) { parts.push(v); v = 0; } } return parts.join('.'); }
/** OCTET STRING contents, joining constructed (chunked) pieces */
export function octets(b, n) { if (!n.cons) return derBytes(b, n); const parts = n.kids.map((k) => octets(b, k)); const tot = parts.reduce((a, x) => a + x.length, 0); const o = new Uint8Array(tot); let q = 0; for (const x of parts) { o.set(x, q); q += x.length; } return o; }

// ---------- binary readers ----------
export class Reader {
  constructor(b, le = true) { this.b = b; this.dv = new DataView(b.buffer, b.byteOffset, b.byteLength); this.p = 0; this.le = le; }
  u8() { return this.b[this.p++]; } u16() { const v = this.dv.getUint16(this.p, this.le); this.p += 2; return v; } u32() { const v = this.dv.getUint32(this.p, this.le); this.p += 4; return v; }
  i32() { const v = this.dv.getInt32(this.p, this.le); this.p += 4; return v; } f64() { const v = this.dv.getFloat64(this.p, this.le); this.p += 8; return v; } f32() { const v = this.dv.getFloat32(this.p, this.le); this.p += 4; return v; }
  i16() { const v = this.dv.getInt16(this.p, this.le); this.p += 2; return v; } i8() { const v = this.dv.getInt8(this.p); this.p += 1; return v; }
  i64() { const v = Number(this.dv.getBigInt64(this.p, this.le)); this.p += 8; return v; }
  bytes(n) { const v = this.b.subarray(this.p, this.p + n); this.p += n; return v; } str(n, enc) { return td(this.bytes(n), enc).replace(/\0[\s\S]*$/, ''); }
  skip(n) { this.p += n; } get left() { return this.b.length - this.p; }
}

/** Minimal PNG writer (RGBA, no filter) -> Uint8Array. For converting decoded icon pixels without a canvas. */
export function pngRGBA(w, h, rgba, zlibSync) {
  const raw = new Uint8Array((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) { raw[y * (w * 4 + 1)] = 0; raw.set(rgba.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1); }
  const crcT = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; crcT[n] = c >>> 0; }
  const crc = (a) => { let c = 0xffffffff; for (const x of a) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const o = new Uint8Array(12 + data.length); const dv = new DataView(o.buffer); dv.setUint32(0, data.length); o.set(te(type), 4); o.set(data, 8); dv.setUint32(8 + data.length, crc(o.subarray(4, 8 + data.length))); return o; };
  const ih = new Uint8Array(13); const d = new DataView(ih.buffer); d.setUint32(0, w); d.setUint32(4, h); ih[8] = 8; ih[9] = 6;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlibSync(raw)), chunk('IEND', new Uint8Array(0))];
  const o = new Uint8Array(parts.reduce((a, x) => a + x.length, 0)); let q = 0; for (const x of parts) { o.set(x, q); q += x.length; } return o;
}
export function sniffType(b) {
  if (!b || b.length < 4) return 'application/octet-stream';
  if (b[0] === 0x89 && b[1] === 0x50) return 'image/png'; if (b[0] === 0xff && b[1] === 0xd8) return 'image/jpeg';
  if (b[0] === 0x47 && b[1] === 0x49) return 'image/gif'; if (b[0] === 0x52 && b[1] === 0x49 && b[8] === 0x57) return 'image/webp';
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44) return 'application/pdf'; if (b[0] === 0x50 && b[1] === 0x4b) return 'application/zip';
  const head = td(b.subarray(0, 200)).trimStart().toLowerCase(); if (head.startsWith('<?xml')) return 'application/xml'; if (head.startsWith('<!doctype html') || head.startsWith('<html')) return 'text/html';
  return 'application/octet-stream';
}
export const extOfType = (t) => ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'application/pdf': 'pdf', 'application/zip': 'zip', 'application/xml': 'xml', 'text/html': 'html', 'text/plain': 'txt', 'text/css': 'css', 'application/javascript': 'js' }[t] || 'bin');
export const SHOWABLE = /^image\/(png|jpeg|gif|webp|svg\+xml|bmp)$/;
