// Statistics data files without SPSS or Stata: SPSS .sav / .zsav (uncompressed, bytecode and zlib compressed) and
// Stata .dta (formats 113–115 and 117–119, with strL), including variable labels and value labels.
import { bytesOf, expand, base, td, Reader, unzlib } from '../vendor/util.js';

const SPSS_EPOCH = 12219379200; // seconds from 1582-10-14 to 1970-01-01
const STATA_EPOCH = Date.UTC(1960, 0, 1);
const SYSMIS = -Number.MAX_VALUE;
const hhmmss = (x) => { const neg = x < 0; x = Math.abs(Math.round(x)); const d = Math.floor(x / 86400), h = Math.floor((x % 86400) / 3600), m = Math.floor((x % 3600) / 60), s = x % 60; return `${neg ? '-' : ''}${d ? d + ' ' : ''}${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`; };
const iso = (ms) => { const d = new Date(ms); return isNaN(d) ? '' : d.toISOString().replace('T', ' ').replace(/(\.000)?Z$/, '').replace(/ 00:00:00$/, ''); };

export function readSav(b) {
  const head = td(b.subarray(0, 4)); if (head !== '$FL2' && head !== '$FL3') return null;
  let r = new Reader(b, true); r.p = 64; const lay = r.i32(); if (lay !== 2 && lay !== 3) { r = new Reader(b, false); }
  r.p = 68; r.i32(); const compression = r.i32(); r.i32(); const ncases = r.i32(); const bias = r.f64(); r.skip(17); const fileLabel = td(r.bytes(64)).trim(); r.skip(3);
  const vars = []; const labelSets = []; let enc = 'windows-1252'; let longNames = {}; let longRaw = null; let enc20 = null; let cpCode = 0; let vls = {}; const docs = []; let slot = 0;
  for (;;) {
    const rt = r.i32();
    if (rt === 2) {
      const type = r.i32(), hasLabel = r.i32(), nMiss = r.i32(), print = r.i32(); r.i32(); const nameRaw = r.bytes(8); const name = '';
      let label = ''; if (hasLabel) { const n = r.i32(); label = r.bytes(n); r.skip((4 - (n % 4)) % 4); }
      const miss = []; for (let i = 0; i < Math.abs(nMiss); i++) miss.push(type === 0 ? r.f64() : r.bytes(8));
      const disc = nMiss > 0 ? miss : nMiss === -3 ? [miss[2]] : [];
      if (type !== -1) vars.push({ name, nameRaw, type, width: type, labelRaw: label, fmt: (print >> 16) & 0xff, dec: print & 0xff, slot, miss: type === 0 ? disc : [], smiss: type > 0 ? disc : [], range: type === 0 && nMiss < 0 ? miss.slice(0, 2) : null });
      slot++;
    } else if (rt === 3) {
      const n = r.i32(); const pairs = []; for (let i = 0; i < n; i++) { const raw = r.bytes(8); const len = r.u8(); const lab = r.bytes(len); r.skip((8 - ((len + 1) % 8)) % 8); pairs.push([raw, lab]); }
      if (r.i32() !== 4) throw new Error('sav: value labels'); const nv = r.i32(); const idx = []; for (let i = 0; i < nv; i++) idx.push(r.i32()); labelSets.push({ pairs, idx });
    } else if (rt === 6) { const n = r.i32(); for (let i = 0; i < n; i++) docs.push(r.bytes(80)); }
    else if (rt === 7) {
      const sub = r.i32(), size = r.i32(), count = r.i32(); const data = r.bytes(size * count);
      if (sub === 20) enc20 = td(data).trim().toLowerCase();
      else if (sub === 3 && size === 4 && count >= 8) { const cc = new DataView(data.buffer, data.byteOffset).getInt32(28, r.le); cpCode = cc; }
      else if (sub === 13) longRaw = data;
      else if (sub === 14) vls = Object.fromEntries(td(data, enc).split(/[\0\t]+/).map((p) => p.split('=')).filter((p) => p.length === 2).map(([k, v]) => [k.trim(), parseInt(v, 10)]));
    } else if (rt === 999) { r.i32(); break; }
    else throw new Error('sav: record ' + rt);
  }
  if (enc20) enc = enc20; else if (cpCode === 65001) enc = 'utf-8'; else if (cpCode === 932) enc = 'shift_jis'; else if (cpCode >= 874 && cpCode <= 1258) enc = 'windows-' + cpCode; else if ([936, 949, 950].includes(cpCode)) enc = { 936: 'gbk', 949: 'euc-kr', 950: 'big5' }[cpCode];
  const E = /utf-?8/.test(enc) ? 'utf-8' : /^(cp|windows-)?1252$/.test(enc) ? 'windows-1252' : /shift|932|sjis/.test(enc) ? 'shift_jis' : enc;
  const dec = (u) => td(u, E);
  if (longRaw) longNames = Object.fromEntries(dec(longRaw).split('\t').map((p) => p.split('=')).filter((p) => p.length === 2));
  for (const v of vars) v.name = dec(v.nameRaw).trim();
  for (const v of vars) { v.label = dec(v.labelRaw || new Uint8Array()).trim(); v.short = v.name; v.name = longNames[v.name] || v.name; delete v.labelRaw; }
  // value labels: index is a 1-based slot number
  const bySlot = Object.fromEntries(vars.map((v) => [v.slot + 1, v]));
  for (const s of labelSets) for (const i of s.idx) { const v = bySlot[i]; if (!v) continue; v.labels = {}; for (const [raw, lab] of s.pairs) { const key = v.type === 0 ? String(new DataView(raw.buffer, raw.byteOffset, 8).getFloat64(0, r.le)) : dec(raw).trimEnd(); v.labels[key] = dec(lab); } }
  // very long strings: the named variable keeps the first segment, following variables are the other segments
  const cols = []; for (let i = 0; i < vars.length; i++) { const v = vars[i]; const short = v.short; const W = vls[short] || vls[v.name]; if (W) { const nseg = Math.ceil(W / 252); v.segments = vars.slice(i, i + nseg).map((x) => ({ slot: x.slot, w: x.type })); v.width = W; i += nseg - 1; } cols.push(v); }
  // data stream
  let data = b.subarray(r.p);
  if (compression === 2) { const zr = new Reader(b, r.le); zr.p = r.p; const zh = zr.i64(); const zt = zr.i64(); zr.p = zt; zr.skip(8 + 8 + 4); const nb = zr.i32(); const parts = []; for (let i = 0; i < nb; i++) { zr.i64(); const co = zr.i64(); zr.i32(); const cs = zr.i32(); parts.push(unzlib(b.subarray(co, co + cs))); } const tot = parts.reduce((a, p) => a + p.length, 0); data = new Uint8Array(tot); let o = 0; for (const p of parts) { data.set(p, o); o += p.length; } void zh; }
  const nslots = slot; const dv = new DataView(data.buffer, data.byteOffset, data.byteLength); const rows = []; let p = 0;
  const readCase = compression ? (() => { let cmds = [], ci = 8; return () => { const out = new Array(nslots); for (let s = 0; s < nslots; s++) { if (ci >= 8) { if (p + 8 > data.length) return null; cmds = data.subarray(p, p + 8); p += 8; ci = 0; } const c = cmds[ci++]; if (c === 0) { s--; continue; } if (c === 252) return null; if (c === 253) { out[s] = data.subarray(p, p + 8); p += 8; } else if (c === 254) out[s] = 'SP'; else if (c === 255) out[s] = SYSMIS; else out[s] = c - bias; } return out; }; })()
    : () => { if (p + nslots * 8 > data.length) return null; const out = new Array(nslots); for (let s = 0; s < nslots; s++) { out[s] = data.subarray(p, p + 8); p += 8; } return out; };
  const num = (x) => (typeof x === 'number' ? x : x === 'SP' ? null : new DataView(x.buffer, x.byteOffset, 8).getFloat64(0, r.le));
  const strOf = (x) => (x === 'SP' ? '        ' : typeof x === 'number' ? '' : x);
  const isDate = (f) => [20, 22, 23, 24, 26, 28, 29, 30, 38, 39].includes(f);
  for (let n = 0; ncases < 0 || n < ncases; n++) {
    const c = readCase(); if (!c) break; const row = {};
    for (const v of cols) {
      if (v.type === 0) { let x = num(c[v.slot]); if (x === SYSMIS || x == null || isNaN(x) || v.miss.includes(x) || (v.range && x >= v.range[0] && x <= v.range[1])) x = null; row[v.name] = x == null ? null : isDate(v.fmt) ? iso((x - SPSS_EPOCH) * 1000) : v.fmt === 21 || v.fmt === 25 ? hhmmss(x) : x; }
      else { const segs = v.segments || [{ slot: v.slot, w: v.width }]; const parts = []; let taken = 0; for (const { slot: s0, w } of segs) { const ns = Math.ceil(w / 8); const buf = new Uint8Array(ns * 8); for (let k = 0; k < ns; k++) { const x = strOf(c[s0 + k]); if (x === '        ') buf.fill(32, k * 8, k * 8 + 8); else if (x.length) buf.set(x, k * 8); } const keep = v.segments ? Math.min(w, 255, v.width - taken) : w; taken += keep; parts.push(buf.subarray(0, keep)); } const all = new Uint8Array(parts.reduce((a, q) => a + q.length, 0)); let o = 0; for (const q of parts) { all.set(q, o); o += q.length; } const sv = dec(all).replace(/[\s\0]+$/, '').replace(/\ufffd+$/, ''); row[v.name] = v.smiss.length && v.smiss.some((m) => dec(m).replace(/[\s\0]+$/, '') === sv) ? null : sv; }
    }
    rows.push(row);
  }
  return { kind: 'SPSS', label: fileLabel, encoding: E, vars: cols.map((v) => ({ name: v.name, label: v.label, type: v.type === 0 ? (isDate(v.fmt) ? 'date' : v.fmt === 21 || v.fmt === 25 ? 'time' : 'number') : 'text', width: v.type === 0 ? 8 : v.width, dec: v.dec, labels: v.labels || null })), rows, compression: ['none', 'bytecode', 'zlib'][compression] || String(compression), docs: docs.map((d) => dec(d).trim()).filter(Boolean) };
}

export function readDta(b) {
  const s = td(b.subarray(0, 11));
  if (s === '<stata_dta>') return readDtaNew(b);
  const v = b[0]; if (v >= 102 && v <= 110 && (b[1] === 1 || b[1] === 2)) throw Object.assign(new Error('old stata'), { userMessage: 'This .dta file was saved by Stata 6 or earlier. Open it in a newer Stata (or Stat/Transfer) and save it again, then open that file here.' });
  if (![111, 113, 114, 115].includes(v)) return null;
  const r = new Reader(b, b[1] === 2); r.p = 4; const K = r.u16(); const N = r.u32(); const label = r.str(81); r.str(18);
  const types = [...r.bytes(K)]; const names = []; for (let i = 0; i < K; i++) names.push(r.str(33)); r.skip(2 * (K + 1));
  const fmts = []; for (let i = 0; i < K; i++) fmts.push(r.str(v >= 114 ? 49 : 12)); const lbln = []; for (let i = 0; i < K; i++) lbln.push(r.str(33)); const vlab = []; for (let i = 0; i < K; i++) vlab.push(r.str(81, 'windows-1252'));
  for (;;) { const t = r.u8(); const len = v >= 111 ? r.u32() : r.u16(); if (t === 0 && len === 0) break; r.skip(len); }
  const T = types.map((t) => (v <= 110 ? (t >= 0x80 ? { str: t - 0x7f } : { 98: 'b', 105: 'h', 108: 'l', 102: 'f', 100: 'd' }[t]) : t <= 244 ? { str: t } : { 251: 'b', 252: 'h', 253: 'l', 254: 'f', 255: 'd' }[t]));
  const rows = []; for (let n = 0; n < N; n++) { const row = {}; T.forEach((t, i) => { row[names[i]] = cell(r, t, fmts[i], 'windows-1252', null, v < 113); }); rows.push(row); }
  const vl = {}; while (r.left > 8) { const len = r.u32(); const nm = r.str(33); r.skip(3); const end = r.p + len; vl[nm] = table(r); r.p = end; }
  return finishDta(label, names, T, fmts, lbln, vlab, rows, vl, v);
}
function table(r) { const n = r.u32(); const tl = r.u32(); const off = []; for (let i = 0; i < n; i++) off.push(r.u32()); const val = []; for (let i = 0; i < n; i++) val.push(r.i32()); const txt = r.bytes(tl); const m = {}; for (let i = 0; i < n; i++) m[String(val[i])] = td(txt.subarray(off[i], txt.indexOf(0, off[i]) < 0 ? txt.length : txt.indexOf(0, off[i])), 'utf-8'); return m; }
function cell(r, t, fmt, enc, strl, old) {
  if (typeof t === 'object' && t.str) return td(r.bytes(t.str), enc).replace(/\0[\s\S]*$/, '');
  if (t === 'strL') return strl(r);
  let x;
  switch (t) { case 'b': x = r.i8(); return x > (old ? 126 : 100) ? null : fmtNum(x, fmt); case 'h': x = r.i16(); return x > (old ? 32766 : 32740) ? null : fmtNum(x, fmt); case 'l': x = r.i32(); return x > (old ? 2147483646 : 2147483620) ? null : fmtNum(x, fmt); case 'f': x = r.f32(); return x > 1.7014117e38 ? null : fmtNum(x, fmt); case 'd': x = r.f64(); return x > 8.988465674311579e307 ? null : fmtNum(x, fmt); }
  return null;
}
function fmtNum(x, fmt) {
  if (/^%-?t[cC]/.test(fmt)) return iso(STATA_EPOCH + x); if (/^%-?t?d/.test(fmt)) return iso(STATA_EPOCH + x * 86400000);
  if (/^%-?tm/.test(fmt)) { const y = 1960 + Math.floor(x / 12), m = ((x % 12) + 12) % 12; return `${y}-${String(m + 1).padStart(2, '0')}`; }
  if (/^%-?tq/.test(fmt)) return `${1960 + Math.floor(x / 4)}q${(((x % 4) + 4) % 4) + 1}`;
  if (/^%-?tw/.test(fmt)) return `${1960 + Math.floor(x / 52)}w${(((x % 52) + 52) % 52) + 1}`;
  if (/^%-?th/.test(fmt)) return `${1960 + Math.floor(x / 2)}h${(((x % 2) + 2) % 2) + 1}`;
  return Math.fround(x) === x && !Number.isInteger(x) ? Number(x.toPrecision(7)) : x;
}
function readDtaNew(b) {
  const text = (tag, from = 0) => { const i = indexOf(b, `<${tag}>`, from); return i < 0 ? -1 : i + tag.length + 2; };
  const rel = +td(b.subarray(text('release'), text('release') + 3)); const le = td(b.subarray(text('byteorder'), text('byteorder') + 3)) === 'LSF';
  const r = new Reader(b, le); r.p = text('K'); const K = rel >= 119 ? r.u32() : r.u16(); r.p = text('N'); const N = rel >= 118 ? r.i64() : r.u32();
  r.p = text('label'); const ll = rel >= 118 ? r.u16() : r.u8(); const label = td(r.bytes(ll));
  const nameLen = rel >= 118 ? 129 : 33, fmtLen = rel >= 118 ? 57 : 49, vlLen = rel >= 118 ? 321 : 81;
  r.p = text('variable_types'); const tcodes = []; for (let i = 0; i < K; i++) tcodes.push(r.u16());
  r.p = text('varnames'); const names = []; for (let i = 0; i < K; i++) names.push(r.str(nameLen, 'utf-8'));
  r.p = text('formats'); const fmts = []; for (let i = 0; i < K; i++) fmts.push(r.str(fmtLen));
  r.p = text('value_label_names'); const lbln = []; for (let i = 0; i < K; i++) lbln.push(r.str(nameLen));
  r.p = text('variable_labels'); const vlab = []; for (let i = 0; i < K; i++) vlab.push(r.str(vlLen, rel >= 118 ? 'utf-8' : 'windows-1252'));
  const T = tcodes.map((t) => (t <= 2045 ? { str: t } : { 32768: 'strL', 65526: 'd', 65527: 'f', 65528: 'l', 65529: 'h', 65530: 'b' }[t]));
  const dataAt = text('data'); const strlAt = indexOf(b, '<strls>', dataAt);
  const gso = {};
  if (strlAt > 0) { const g = new Reader(b, le); g.p = strlAt + 7; while (td(b.subarray(g.p, g.p + 3)) === 'GSO') { g.p += 3; const v = g.u32(); const o = rel >= 118 ? g.i64() : g.u32(); const t = g.u8(); const len = g.u32(); const raw = g.bytes(len); gso[v + ':' + o] = t === 130 ? td(raw.subarray(0, raw[len - 1] === 0 ? len - 1 : len), 'utf-8') : `[binary ${len} bytes]`; } }
  const strl = (rr) => { let v, o; if (rel === 117) { v = rr.u32(); o = rr.u32(); } else if (rel === 118) { v = rr.u16(); if (le) { const lo = rr.u32(), hi = rr.u16(); o = hi * 2 ** 32 + lo; } else { const hi = rr.u16(), lo = rr.u32(); o = hi * 2 ** 32 + lo; } } else { const a = rr.bytes(3); v = le ? a[0] | (a[1] << 8) | (a[2] << 16) : (a[0] << 16) | (a[1] << 8) | a[2]; if (le) { const lo = rr.u32(), hi = rr.u8(); o = hi * 2 ** 32 + lo; } else { const hi = rr.u8(), lo = rr.u32(); o = hi * 2 ** 32 + lo; } } return v === 0 && o === 0 ? '' : gso[v + ':' + o] ?? ''; };
  r.p = dataAt; const rows = [];
  for (let n = 0; n < N; n++) { const row = {}; T.forEach((t, i) => { row[names[i]] = cell(r, t, fmts[i], rel >= 118 ? 'utf-8' : 'windows-1252', strl); }); rows.push(row); }
  const vl = {}; let p = text('value_labels');
  if (p > 0) { r.p = p; while (td(b.subarray(r.p, r.p + 5)) === '<lbl>') { r.p += 5; const len = r.u32(); const nm = r.str(nameLen); r.skip(3); const end = r.p + len; vl[nm] = table(r); r.p = end + 6; } }
  return finishDta(label, names, T, fmts, lbln, vlab, rows, vl, rel);
}
function indexOf(b, s, from = 0) { const n = new TextEncoder().encode(s); outer: for (let i = from; i <= b.length - n.length; i++) { for (let j = 0; j < n.length; j++) if (b[i + j] !== n[j]) continue outer; return i; } return -1; }
function finishDta(label, names, T, fmts, lbln, vlab, rows, vl, rel) {
  return { kind: 'Stata', label, release: rel, vars: names.map((n, i) => ({ name: n, label: vlab[i], type: typeof T[i] === 'object' || T[i] === 'strL' ? 'text' : /^%-?t/.test(fmts[i]) ? 'date' : 'number', width: T[i]?.str || (T[i] === 'strL' ? 'strL' : 8), format: fmts[i], labels: lbln[i] && vl[lbln[i]] ? vl[lbln[i]] : null })), rows };
}
/** replace codes by their value labels (for the "labels" view and CSV) */
export function labelled(d) { const L = d.vars.filter((v) => v.labels); if (!L.length) return d.rows; return d.rows.map((r) => { const o = { ...r }; for (const v of L) { const k = r[v.name]; if (k != null && v.labels[String(k)] != null) o[v.name] = v.labels[String(k)]; } return o; }); }
/** quick summary per variable: filled, missing, distinct, min, max, mean */
export function summary(d) {
  return d.vars.map((v) => { const xs = d.rows.map((r) => r[v.name]); const ok = xs.filter((x) => x !== null && x !== ''); const nums = v.type === 'number' ? ok.map(Number).filter((x) => !isNaN(x)) : []; const mean = nums.length ? nums.reduce((a, x) => a + x, 0) / nums.length : '';
    return { name: v.name, label: v.label, type: v.type, filled: ok.length, missing: xs.length - ok.length, distinct: new Set(ok.map(String)).size, min: nums.length ? Math.min(...nums) : '', max: nums.length ? Math.max(...nums) : '', mean: mean === '' ? '' : Math.round(mean * 1000) / 1000, labels: v.labels ? Object.entries(v.labels).map(([k, l]) => `${k}=${l}`).join('; ') : '' }; });
}
export async function parse(list) {
  const files = await expand(list, (p) => /\.(sav|zsav|dta)$/i.test(p));
  const out = [];
  for (const { path, file } of files) { const b = await bytesOf(file); const d = /\.dta$/i.test(path) ? readDta(b) : readSav(b); if (d) out.push({ ...d, file: base(path) }); }
  return out.length ? out : null;
}
