// R data files: .rds and .RData / .rda (gzip or uncompressed, format 2 and 3, XDR). Data frames, matrices, vectors, factors, dates and lists.
import { bytesOf, expand, base, gunzip, td } from '../vendor/util.js';
import { table, col, autoTable, overview, userError } from '../vendor/kit.js';
export class RD {
  constructor(b) { this.b = b; this.dv = new DataView(b.buffer, b.byteOffset, b.byteLength); this.p = 0; this.refs = []; this.enc = ''; }
  int() { const v = this.dv.getInt32(this.p); this.p += 4; return v; } dbl() { const v = this.dv.getFloat64(this.p); this.p += 8; return v; }
  len() { const n = this.int(); return n === -1 ? this.int() * 2 ** 32 + this.int() : n; }
  head() { if (td(this.b.subarray(0, 5)).startsWith('RDX')) this.p = 5; const f = td(this.b.subarray(this.p, this.p + 2)); if (f === 'A\n') throw userError('This R file was saved as text (ascii = TRUE), which is not supported. Save it again with saveRDS() or save().'); if (f !== 'X\n') return false; this.p += 2; const v = this.int(); this.p += 8; if (v === 3) { const n = this.int(); this.enc = td(this.b.subarray(this.p, this.p + n)); this.p += n; } return v === 2 || v === 3; }
  isNA() { return this.dv.getUint32(this.p + 4) === 1954 && (this.dv.getUint32(this.p) & 0x7ff00000) === 0x7ff00000; }
  item() {
    const f = this.int(), t = f & 255, hasA = f & 512, hasT = f & 1024; const V = (type, v) => { const o = { t: type, v, a: {} }; if (hasA) o.a = this.attrs(); return o; };
    switch (t) {
      case 254: case 253: case 252: case 251: case 250 + 100: case 242: case 241: return { t: 'NULL', v: null, a: {} };
      case 255: { const i = f >> 8 || this.int(); return this.refs[i - 1] || { t: 'env', v: null, a: {} }; }
      case 249: case 250: case 247: { this.int(); const n = this.int(); for (let i = 0; i < n; i++) this.item(); const o = { t: 'env', v: null, a: {} }; this.refs.push(o); return o; }
      case 1: { const s = this.item(); const o = { t: 'sym', v: s.v, a: {} }; this.refs.push(o); return o; }
      case 4: { this.int(); const o = { t: 'env', v: null, a: {} }; this.refs.push(o); for (let i = 0; i < 4; i++) this.item(); return o; }
      case 2: case 6: case 5: case 3: case 239: case 240: { const o = { t: t === 3 ? 'function' : t === 6 ? 'call' : 'pairs', v: [], a: {} }; if (hasA) o.a = this.attrs(); const tag = hasT ? this.item() : null; o.v.push([tag?.v || '', this.item()]); const rest = this.item(); if (rest.t === 'pairs' || rest.t === 'call') o.v.push(...rest.v); return o; }
      case 9: { const n = this.int(); if (n === -1) return { t: 'chr', v: null, a: {} }; const x = this.b.subarray(this.p, this.p + n); this.p += n; const g = f >> 12; return { t: 'chr', v: g & 4 ? td(x, 'windows-1252') : td(x, g & 8 || !this.enc || /utf-?8/i.test(this.enc) ? 'utf-8' : this.enc), a: {} }; }
      case 7: case 8: { const n = this.int(); this.p += n; return { t: 'function', v: null, a: {} }; }
      case 10: case 13: { const n = this.len(); const v = new Array(n); for (let i = 0; i < n; i++) { const x = this.int(); v[i] = x === -2147483648 ? null : t === 10 ? !!x : x; } return V(t === 10 ? 'lgl' : 'int', v); }
      case 14: { const n = this.len(); const v = new Array(n); for (let i = 0; i < n; i++) { const na = this.isNA(); const x = this.dbl(); v[i] = na ? null : x; } return V('dbl', v); }
      case 15: { const n = this.len(); const v = []; for (let i = 0; i < n; i++) { const r = this.dbl(), m = this.dbl(); v.push(`${r}${m < 0 ? '-' : '+'}${Math.abs(m)}i`); } return V('cplx', v); }
      case 16: { const n = this.len(); const v = new Array(n); for (let i = 0; i < n; i++) v[i] = this.item().v; return V('str', v); }
      case 19: case 20: { const n = this.len(); const v = new Array(n); for (let i = 0; i < n; i++) v[i] = this.item(); return V('list', v); }
      case 24: { const n = this.len(); const v = [...this.b.subarray(this.p, this.p + n)]; this.p += n; return V('raw', v); }
      case 25: return V('S4', null);
      case 22: { const o = { t: 'env', v: null, a: {} }; this.refs.push(o); this.item(); this.item(); if (hasA) o.a = this.attrs(); return o; }
      case 23: { const o = { t: 'env', v: null, a: {} }; this.refs.push(o); if (hasA) this.attrs(); return o; }
      case 238: { const info = this.item(), st = this.item(), at = this.item(); const cls = info.v?.[0]?.[1]?.v || ''; let o; if (/compact_(int|real)seq/.test(cls)) { const [n, a, by] = st.v; o = { t: cls.includes('int') ? 'int' : 'dbl', v: Array.from({ length: n }, (_, i) => a + i * by), a: {} }; } else if (/deferred_string/.test(cls)) { const src = st.v[0][1]; o = { t: 'str', v: src.v.map((x) => (x == null ? null : String(x))), a: {} }; } else if (/^wrap_/.test(cls)) { const src = st.t === 'list' ? st.v[0] : st.v[0][1]; o = { t: src.t, v: src.v, a: { ...src.a } }; } else throw userError('This R file uses a storage form that is not supported: ' + cls); if (at.t === 'pairs') for (const [k, v] of at.v) o.a[k] = v; return o; }
      case 21: throw userError('This R file holds compiled functions, which cannot be shown.');
      default: throw userError('This R file holds an object type that is not supported (' + t + ').');
    }
  }
  attrs() { const p = this.item(); const o = {}; if (p.t === 'pairs') for (const [k, v] of p.v) o[k] = v; return o; }
}
const p2 = (n) => String(n).padStart(2, '0'); const cls = (o) => o.a?.class?.v || [];
export function values(o) {
  if (!o || !Array.isArray(o.v)) return []; const c = cls(o); if (c.includes('factor') && o.a.levels) return o.v.map((x) => (x == null ? '' : o.a.levels.v[x - 1] ?? ''));
  if (c.includes('Date')) return o.v.map((x) => (x == null || !isFinite(x) ? '' : new Date(Math.floor(x) * 86400000).toISOString().slice(0, 10)));
  if (c.includes('POSIXct')) { const day = o.v.every((x) => x == null || !isFinite(x) || x % 86400 === 0); return o.v.map((x) => (x == null || !isFinite(x) ? '' : new Date(x * 1000).toISOString().slice(0, day ? 10 : 19).replace('T', ' '))); }
  if (c.includes('hms') || c.includes('difftime')) return o.v.map((x) => (x == null ? '' : c.includes('hms') ? `${p2(Math.floor(x / 3600))}:${p2(Math.floor(x / 60) % 60)}:${p2(Math.floor(x % 60))}` : x));
  if (o.t === 'list') { if (c.includes('POSIXlt')) { const g = (k) => o.v[(o.a.names?.v || []).indexOf(k)]?.v || []; return g('year').map((y, i) => (y == null ? '' : `${y + 1900}-${p2(g('mon')[i] + 1)}-${p2(g('mday')[i])} ${p2(g('hour')[i])}:${p2(g('min')[i])}:${p2(Math.floor(g('sec')[i]))}`)); } return o.v.map((x) => values(x).join(', ')); }
  if (o.t === 'pairs' || o.t === 'call') return []; return o.v.map((x) => (x == null ? '' : typeof x === 'boolean' ? (x ? 'TRUE' : 'FALSE') : typeof x === 'number' && isNaN(x) ? 'NaN' : x));
}
const kindOf = (o) => cls(o)[0] || ({ dbl: 'numeric', int: 'integer', str: 'character', lgl: 'logical', cplx: 'complex' }[o.t] || o.t);
export function toTable(o) {
  if (o.t === 'list' && cls(o).includes('data.frame')) { const cols = [], heads = [], kinds = []; const n = o.a.names?.v || []; o.v.forEach((c, i) => { if (c.a?.dim && c.a.dim.v.length === 2 && !cls(c).includes('data.frame')) { const [r, k] = c.a.dim.v; const v = values(c); for (let j = 0; j < k; j++) { cols.push(v.slice(j * r, (j + 1) * r)); heads.push(`${n[i]}.${j + 1}`); kinds.push(kindOf(c)); } } else if (c.t === 'list' && cls(c).includes('data.frame')) { const t = toTable(c); t.head.forEach((h, j) => { cols.push(t.rows.map((r) => r[j])); heads.push(`${n[i]}.${h}`); kinds.push(t.kinds[j]); }); } else { cols.push(values(c)); heads.push(n[i] ?? 'V' + (i + 1)); kinds.push(kindOf(c)); } }); const rn = o.a['row.names']; const len = Math.max(0, ...cols.map((c) => c.length)); const named = rn?.t === 'str' && rn.v.length === len && !rn.v.every((x, i) => x === String(i + 1)); if (named) { cols.unshift(rn.v); heads.unshift('row'); kinds.unshift('row name'); } return { head: heads, kinds, rows: Array.from({ length: len }, (_, i) => cols.map((c) => c[i] ?? '')) }; }
  const dim = o.a?.dim?.v; if (dim && dim.length === 2 && Array.isArray(o.v)) { const [r, c] = dim, v = values(o), dn = o.a.dimnames?.v || []; const rn = dn[0]?.v, cn = dn[1]?.v; const k = kindOf(o); return { head: [...(rn ? ['row'] : []), ...Array.from({ length: c }, (_, j) => cn?.[j] ?? 'V' + (j + 1))], kinds: [...(rn ? ['row name'] : []), ...Array(c).fill(k)], rows: Array.from({ length: r }, (_, i) => [...(rn ? [rn[i]] : []), ...Array.from({ length: c }, (_, j) => v[j * r + i])]) }; }
  if (['dbl', 'int', 'str', 'lgl', 'cplx', 'raw'].includes(o.t)) { const v = values(o), n = o.a?.names?.v; return { head: [...(n ? ['name'] : []), 'value'], kinds: [...(n ? ['name'] : []), kindOf(o)], rows: v.map((x, i) => (n ? [n[i], x] : [x])) }; } return null;
}
const describe = (o, name, d = 0) => { const pre = '  '.repeat(d) + (name ? `${name}: ` : ''); if (o.t === 'NULL') return pre + 'NULL'; if (cls(o).includes('data.frame')) { const t = toTable(o); return `${pre}data.frame ${t.rows.length} × ${t.head.length}`; } if (o.t === 'list') return `${pre}${cls(o).join('/') || 'list'} (${o.v.length})\n` + o.v.slice(0, 200).map((x, i) => describe(x, o.a.names?.v?.[i] || `[${i + 1}]`, d + 1)).join('\n'); if (Array.isArray(o.v) && !['pairs', 'call', 'function'].includes(o.t)) { const v = values(o); return `${pre}${kindOf(o)} [${v.length}] ${v.slice(0, 8).join(', ')}${v.length > 8 ? ', …' : ''}`; } return `${pre}(${o.t})`; };
export function readR(b, name) {
  if (b[0] === 0x1f && b[1] === 0x8b) b = gunzip(b); if (b[0] === 0xfd && b[1] === 0x37) throw userError('This R file is compressed with xz. Save it again with save(…, compress = "gzip") to open it here.'); if (b[0] === 0x42 && b[1] === 0x5a) throw userError('This R file is compressed with bzip2. Save it again with compress = "gzip" to open it here.');
  const multi = td(b.subarray(0, 3)) === 'RDX'; const r = new RD(b); if (!r.head()) return null; const x = r.item(); return multi ? (x.t === 'pairs' ? x.v : []) : [[name, x]];
}
export async function build(list, L) {
  const objs = []; for (const { path, file } of await expand(list, (p) => /\.(rds|rdata|rda)$/i.test(p))) { const r = readR(await bytesOf(file), base(path).replace(/\.[^.]+$/, '')); if (!r) throw userError('This is not an R data file: ' + base(path)); objs.push(...r); } if (!objs.length) return null; const tabs = [];
  const collect = (n, o, d) => { const t = toTable(o); if (t && t.head.length) tabs.push({ name: n, kind: kindOf(o), ...t }); else if (o.t === 'list' && d < 4) o.v.forEach((x, i) => { const k = o.a.names?.v?.[i] || `[${i + 1}]`; if (x.t === 'list' || (Array.isArray(x.v) && x.v.length > 1 && !['pairs', 'call', 'function'].includes(x.t))) collect(`${n}$${k}`, x, d + 1); }); }; for (const [n, o] of objs) collect(n, o, 0);
  return { title: objs.map(([n]) => n).join(', '), tabs, objs, sections: [
    ...tabs.slice(0, 40).map((t) => autoTable(t.name, t.head, t.rows)),
    { kind: 'items', title: L('Structure', '構造'), items: objs.map(([n, o]) => ({ title: n, sub: kindOf(o), text: describe(o, n) })) },
    tabs.length && table(L('Columns', '列'), [col('t', L('Object', 'オブジェクト')), col('n', L('Column', '列')), col('k', L('Type', '型')), col('miss', L('Missing', '欠損'), { num: true }), col('d', L('Distinct', '種類'), { num: true })], tabs.flatMap((t) => t.head.map((h, i) => ({ t: t.name, n: h, k: t.kinds[i], miss: t.rows.filter((r) => r[i] === '').length, d: new Set(t.rows.map((r) => r[i])).size })))),
    overview(L('Overview', 'まとめ'), [[L('Objects', 'オブジェクト'), objs.length], [L('Tables', '表'), tabs.length], [L('Rows', '行'), tabs.reduce((a, t) => a + t.rows.length, 0)]], [], [{ title: L('Tables (rows)', '表（行数）'), rows: tabs.map((t) => [t.name, t.rows.length]).sort((a, b) => b[1] - a[1]).slice(0, 15) }]),
  ] };
}
