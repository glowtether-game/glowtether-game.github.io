// Apple property lists: binary (bplist00) and XML .plist, plus .webloc, .mobileconfig (unsigned), .strings and .savedState-style
// plists. Shows every key as a tree table and converts binary ⇄ XML and to JSON.
import { bytesOf, expand, base, plist, plistXml, plainJson, sniffType, toB64 } from '../vendor/util.js';

export const uidOf = (x) => (x && typeof x === 'object' && !Array.isArray(x) && !(x instanceof Uint8Array) ? x.UID ?? x['CF$UID'] ?? null : null);
export function flatten(v, path = '', out = []) {
  const kind = v instanceof Uint8Array ? 'data' : v instanceof Date ? 'date' : Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v === 'object' ? (uidOf(v) != null && Object.keys(v).length === 1 ? 'uid' : 'dict') : typeof v === 'number' ? (Number.isInteger(v) ? 'integer' : 'real') : typeof v;
  const depth = path ? path.split('/').length - 1 : 0;
  if (kind === 'dict') { if (path) out.push({ path, key: path.split('/').pop(), depth, kind, value: `${Object.keys(v).length} keys` }); for (const [k, x] of Object.entries(v)) flatten(x, (path ? path + '/' : '/') + k.replace(/\//g, '∕'), out); }
  else if (kind === 'array') { out.push({ path: path || '/', key: (path || '/').split('/').pop(), depth, kind, value: `${v.length} items` }); v.forEach((x, i) => flatten(x, (path || '') + '/' + i, out)); }
  else out.push({ path, key: path.split('/').pop(), depth, kind, value: kind === 'data' ? `${v.length} bytes${sniffType(v) ? ' · ' + sniffType(v) : ''}` : kind === 'date' ? v.toISOString() : kind === 'uid' ? `UID ${uidOf(v)}` : String(v), raw: v });
  return out;
}
/** NSKeyedArchiver plists: resolve $objects / $top into a readable tree */
export function unarchive(v) {
  if (!v || v.$archiver !== 'NSKeyedArchiver' || !Array.isArray(v.$objects)) return null;
  const objs = v.$objects; const seen = new Map();
  const res = (x, d = 0) => { if (d > 40) return '…'; const u = uidOf(x); if (u != null) { const o = objs[u]; if (o === '$null') return null; if (seen.has(u)) return seen.get(u); seen.set(u, '…'); const out = conv(o, d + 1); seen.set(u, out); return out; } return conv(x, d + 1); };
  const conv = (o, d) => { if (!o || typeof o !== 'object' || o instanceof Uint8Array || o instanceof Date) return o; if (Array.isArray(o)) return o.map((x) => res(x, d));
    const cls = o.$class ? objs[uidOf(o.$class)]?.$classname : null;
    if (o['NS.keys'] && o['NS.objects']) { const r = {}; o['NS.keys'].forEach((k, i) => { r[String(res(k, d))] = res(o['NS.objects'][i], d); }); return r; }
    if (o['NS.objects']) return o['NS.objects'].map((x) => res(x, d)); if (o['NS.string'] != null) return o['NS.string']; if (o['NS.time'] != null) return new Date(Date.UTC(2001, 0, 1) + o['NS.time'] * 1000); if (o['NS.bytes']) return o['NS.bytes']; if (o['NS.relative']) return res(o['NS.relative'], d);
    const r = {}; if (cls) r.$class = cls; for (const [k, x] of Object.entries(o)) if (k !== '$class') r[k] = res(x, d); return r; };
  const top = {}; for (const [k, x] of Object.entries(v.$top || {})) top[k] = res(x); return top;
}
export async function parse(list) {
  const files = await expand(list, (p) => /\.(plist|webloc|mobileconfig|strings|bplist|savedstate|xml)$/i.test(p) || !/\.[a-z0-9]{1,8}$/i.test(p));
  const out = [];
  for (const { path, file } of files) {
    const b = await bytesOf(file); let v; try { v = plist(b); } catch (e) { continue; } if (v === undefined) continue;
    const binary = String.fromCharCode(...b.subarray(0, 6)) === 'bplist';
    const un = unarchive(v); const shown = un || v;
    out.push({ file: base(path), binary, value: v, archived: !!un, rows: flatten(shown), url: /\.webloc$/i.test(path) && v && v.URL ? v.URL : '', size: b.length });
  }
  return out.length ? out : null;
}
export const toXml = (v) => plistXml(v);
export const toJson = (v) => JSON.stringify(plainJson(v), null, 2);
export { toB64 };
