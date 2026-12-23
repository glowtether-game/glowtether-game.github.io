// DBF tables: dBase, FoxPro, Visual FoxPro, Clipper and the .dbf of a shapefile; memo files .dbt / .fpt next to them; .cpg for the code page.
import { bytesOf, textOf, expand, base, tally, byCount } from '../vendor/util.js';
import { readDbf, cpg } from './dbf.js';
export { readDbf, cpg };
export async function parse(list, { encoding = null, keepDeleted = false } = {}) {
  const files = await expand(list, (p) => /\.(dbf|dbt|fpt|cpg)$/i.test(p));
  const stem = (p) => p.replace(/\.[^.]+$/, '').toLowerCase();
  const memos = {}; const cpgs = {};
  for (const { path, file } of files) { if (/\.(dbt|fpt)$/i.test(path)) memos[stem(path)] = { data: await bytesOf(file), fpt: /\.fpt$/i.test(path) }; if (/\.cpg$/i.test(path)) cpgs[stem(path)] = cpg(await textOf(file)); }
  const tables = [];
  for (const { path, file } of files) { if (!/\.dbf$/i.test(path)) continue; const d = readDbf(await bytesOf(file), { memo: memos[stem(path)], encoding: encoding || cpgs[stem(path)] || null, keepDeleted }); if (d) tables.push({ ...d, file: base(path) }); }
  return tables.length ? tables : null;
}
export const TYPES = { C: 'Text', N: 'Number', F: 'Float', D: 'Date', L: 'Logical', M: 'Memo', I: 'Integer', B: 'Double / binary', Y: 'Currency', T: 'Date-time', '@': 'Timestamp', G: 'General (OLE)', O: 'Double', P: 'Picture' };
export function fieldSummary(t) { return t.fields.map((f) => { const xs = t.rows.map((r) => r[f.name]); const filled = xs.filter((x) => x !== null && x !== '').length; return { name: f.name, type: `${f.type} · ${TYPES[f.type] || ''}`, len: f.len, dec: f.dec, filled, empty: xs.length - filled, distinct: new Set(xs.map(String)).size }; }); }
