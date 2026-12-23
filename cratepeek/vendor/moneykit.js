// Shared pieces of the money apps: monthly / yearly sums and a bookkeeping table.
import { ym, round2, byKey, tally } from './util.js';
import { table, col } from './kit.js';
export const M = (k, l) => col(k, l, { num: true });
/** Rows grouped by a key, with every column in `keys` summed. */
export function group(rows, keyOf, keys) { const m = new Map(); for (const r of rows) { const k = keyOf(r); if (k == null || k === '') continue; if (!m.has(k)) m.set(k, { key: k, count: 0, ...Object.fromEntries(keys.map((x) => [x, 0])) }); const o = m.get(k); o.count++; for (const x of keys) o[x] += +r[x] || 0; } for (const o of m.values()) for (const x of keys) o[x] = round2(o[x]); return [...m.values()]; }
export const byMonth = (rows, keys) => group(rows, (r) => ym(r.date), keys).sort((a, b) => (a.key < b.key ? -1 : 1)); export const byYear = (rows, keys) => group(rows, (r) => (r.date && !isNaN(r.date) ? String(r.date.getFullYear()) : ''), keys).sort((a, b) => (a.key < b.key ? -1 : 1));
export const curs = (rows) => [...new Set(rows.map((r) => r.cur).filter(Boolean))];
export { table, col, round2, tally, byKey };
