// Firefox profile database places.sqlite: history (moz_places + moz_historyvisits, times in microseconds since 1970)
// and bookmarks (moz_bookmarks: type 1 bookmark, 2 folder). Also reads Waterfox, LibreWolf, Floorp and Zen, which use the same file.
import { bytesOf, expand, escHtml, tally, byCount, byKey } from '../vendor/util.js';

const us = (v) => (v ? new Date(Number(v) / 1000) : null);
export const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const VT = { 1: 'link', 2: 'typed', 3: 'bookmark', 4: 'embed', 5: 'redirect', 6: 'redirect', 7: 'download', 8: 'frame', 9: 'reload' };
export function readDb(SQL, bytes) {
  const db = new SQL.Database(bytes);
  try {
    const q = (s) => { const r = db.exec(s); return r[0] ? r[0].values.map((v) => Object.fromEntries(r[0].columns.map((c, i) => [c, v[i]]))) : []; };
    const tables = q("select name from sqlite_master where type='table'").map((r) => r.name); if (!tables.includes('moz_places')) return null;
    const visits = tables.includes('moz_historyvisits') ? q('select v.visit_date t, v.visit_type vt, p.url, p.title from moz_historyvisits v join moz_places p on p.id = v.place_id order by v.visit_date desc') : [];
    const pages = q('select url, title, visit_count n, last_visit_date t, typed from moz_places where visit_count > 0 order by visit_count desc');
    const bm = tables.includes('moz_bookmarks') ? q('select b.id, b.type, b.parent, b.title, b.dateAdded t, p.url from moz_bookmarks b left join moz_places p on p.id = b.fk') : [];
    const byId = Object.fromEntries(bm.map((b) => [b.id, b]));
    const ROOT = { menu: 'Bookmarks Menu', toolbar: 'Bookmarks Toolbar', unfiled: 'Other Bookmarks', mobile: 'Mobile Bookmarks' };
    const path = (b) => { const out = []; let p = byId[b.parent]; let n = 0; while (p && p.parent && p.id !== p.parent && n++ < 30) { out.unshift(ROOT[p.title] || p.title || ''); p = byId[p.parent]; } return out.filter(Boolean).join(' / '); };
    return {
      visits: visits.map((v) => ({ time: us(v.t), url: v.url, title: v.title || '', how: VT[v.vt] || '' })),
      pages: pages.map((p) => ({ url: p.url, title: p.title || '', n: Number(p.n), typed: Number(p.typed || 0), last: us(p.t) })),
      bookmarks: bm.filter((b) => b.type === 1 && b.url && !/^place:/.test(b.url)).map((b) => ({ title: b.title || b.url, url: b.url, folder: path(b), added: us(b.t) })),
    };
  } finally { db.close(); }
}
export async function parse(list, { sql }) {
  const files = await expand(list, (p) => /places\.sqlite$|\.sqlite$/i.test(p));
  const parts = [];
  for (const { file } of files) { const b = await bytesOf(file); if (String.fromCharCode(...b.subarray(0, 15)) !== 'SQLite format 3') continue; const r = readDb(await sql(), b); if (r) parts.push(r); }
  if (!parts.length) return null;
  const d = { visits: parts.flatMap((p) => p.visits), pages: parts.flatMap((p) => p.pages), bookmarks: parts.flatMap((p) => p.bookmarks) };
  const vt = d.visits.filter((v) => v.time); d.sites = byCount(tally(d.visits, (v) => host(v.url))).slice(0, 20);
  d.perDay = byKey(tally(vt, (v) => v.time.toISOString().slice(0, 10))).slice(-60); d.hours = Array.from({ length: 24 }, (_, h) => [String(h), vt.filter((v) => v.time.getHours() === h).length]);
  d.folders = byCount(tally(d.bookmarks, (b) => b.folder || '—')); d.first = vt.at(-1)?.time; d.last = vt[0]?.time;
  return d;
}
/** Netscape bookmarks file with the Firefox folder tree (Chrome, Edge and every browser import it) */
export function bookmarksHtml(bms) {
  const tree = { kids: {}, items: [] };
  for (const b of bms) { let n = tree; for (const part of (b.folder || '').split(' / ').filter(Boolean)) n = n.kids[part] ||= { kids: {}, items: [] }; n.items.push(b); }
  const w = (n, ind) => Object.entries(n.kids).map(([k, c]) => `${ind}<DT><H3>${escHtml(k)}</H3>\n${ind}<DL><p>\n${w(c, ind + '    ')}${ind}</DL><p>\n`).join('') + n.items.map((b) => `${ind}<DT><A HREF="${escHtml(b.url)}" ADD_DATE="${b.added ? Math.floor(b.added / 1000) : ''}">${escHtml(b.title)}</A>\n`).join('');
  return `<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n${w(tree, '    ')}</DL><p>\n`;
}
