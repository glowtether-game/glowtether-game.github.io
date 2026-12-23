// Google Takeout "My Activity" (Search, and other products) as JSON or HTML -> searches by month, hour and word.
import { textOf, parseDate, tally, byKey, byCount, expand, parseXml, all, text, htmlText } from '../vendor/util.js';

const PREFIX = /^(Searched for|Visited|Viewed|Watched|Used|Searched|Gesucht nach|Besucht|Recherche :|Recherché|A recherché|Consulté|Buscaste|Visitaste|Pesquisou|Visitou|検索語:|検索:|アクセス:|閲覧:|검색어:|방문:)\s*/i;
export function kindOf(title) { if (/^(Searched|Gesucht|Recherch|Buscaste|Pesquisou|検索|검색)/i.test(title)) return 'search'; if (/^(Visited|Besucht|Consulté|Visitaste|Visitou|アクセス|방문)/i.test(title)) return 'visit'; return 'other'; }
function queryOf(o) {
  try { const u = new URL(o.titleUrl); const q = u.searchParams.get('q'); if (q && u.pathname.includes('search')) return q; } catch (e) {}
  return String(o.title || '').replace(PREFIX, '').trim();
}
export function fromJson(arr) {
  return arr.filter((o) => o && o.time).map((o) => ({ time: parseDate(o.time), product: (o.products || [o.header || ''])[0] || o.header || '', kind: kindOf(o.title || ''), text: queryOf(o), url: o.titleUrl || '' }));
}
/** HTML version: each entry is a .content-cell with "Searched for <a>…</a><br>Jan 1, 2024, 10:00:00 AM UTC" */
export function fromHtml(html, product) {
  const doc = parseXml(html, { html: true }); const out = [];
  for (const cell of all(doc, 'div')) {
    if (!/content-cell/.test(cell.attrs.class || '') || /mdl-typography--text-right/.test(cell.attrs.class || '')) continue;
    const a = all(cell, 'a')[0]; const lines = htmlText(cell.kids.map((k) => (typeof k === 'string' ? k : k.name === 'br' ? '\n' : text(k))).join('')).split('\n').map((s) => s.trim()).filter(Boolean);
    if (lines.length < 2) continue;
    const time = parseDate(lines[lines.length - 1].replace(/\u202f/g, ' ').replace(/ ([A-Z]{2,4})$/, ' UTC')); if (!time || isNaN(time)) continue;
    out.push({ time, product, kind: kindOf(lines[0]), text: a ? text(a).trim() : lines[0].replace(PREFIX, ''), url: a ? a.attrs.href || '' : '' });
  }
  return out;
}
const STOP = new Set('the a an of to in for and on is how what with by at from i my you your are can do does be best vs or near me new it this that de la le el en y et der die das und の に は を と で が'.split(' '));
export async function parse(list) {
  const files = await expand(list, (p) => /my ?activity\.(json|html)$/i.test(p) || /\.(json|html)$/i.test(p));
  const ev = [];
  for (const { path, file } of files) {
    const product = (path.split('/').slice(-2, -1)[0] || '').replace(/^.*My Activity\/?/i, '');
    const s = await textOf(file);
    if (/\.json$/i.test(path)) { try { const j = JSON.parse(s); if (Array.isArray(j)) ev.push(...fromJson(j)); } catch (e) {} }
    else if (/content-cell/.test(s)) ev.push(...fromHtml(s, product));
  }
  const items = ev.filter((e) => e.time && !isNaN(e.time)).sort((a, b) => b.time - a.time);
  if (!items.length) return null;
  const searches = items.filter((e) => e.kind === 'search');
  const words = byCount(tally(searches.flatMap((s) => s.text.toLowerCase().split(/[\s,.!?"'()]+/).filter((w) => w.length > 1 && !STOP.has(w))), (w) => w)).slice(0, 30);
  return { items, searches,
    perMonth: byKey(tally(searches, (s) => s.time.toISOString().slice(0, 7))),
    perHour: [...Array(24)].map((_, h) => [String(h), searches.filter((s) => s.time.getHours() === h).length]),
    perDay: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d, i) => [d, searches.filter((s) => s.time.getDay() === i).length]),
    top: byCount(tally(searches, (s) => s.text.toLowerCase())).slice(0, 25), words, products: byCount(tally(items, (e) => e.product)) };
}
