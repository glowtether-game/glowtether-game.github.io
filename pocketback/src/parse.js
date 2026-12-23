// Pocket export: part_000000.csv (title,url,time_added,tags,status) from the 2025 export, and the older ril_export.html
// (<h1>Unread</h1><ul><li><a href time_added tags>title</a></li>…<h1>Read Archive</h1>…). Pocket was shut down in 2025.
import { textOf, csvObjects, parseXml, all, text, expand, base, tally, byCount, byKey, escHtml } from '../vendor/util.js';
import { host } from './util2.js';

export function readHtml(html) {
  const doc = parseXml(html, { html: true }); const out = []; let status = 'unread';
  const walk = (n) => { for (const k of n.kids || []) { if (typeof k === 'string') continue; const nm = k.name.toLowerCase(); if (/^h[12]$/.test(nm)) status = /read|archive/i.test(text(k)) && !/unread/i.test(text(k)) ? 'archive' : 'unread'; else if (nm === 'a' && k.attrs.href) out.push({ title: text(k).trim() || k.attrs.href, url: k.attrs.href, added: k.attrs.time_added ? new Date(+k.attrs.time_added * 1000) : null, tags: (k.attrs.tags || '').split(',').filter(Boolean), status }); else walk(k); } };
  walk(doc); return out;
}
export function readCsv(t) { return csvObjects(t, ['url']).rows.filter((r) => r.url).map((r) => ({ title: r.title || r.url, url: r.url, added: r.time_added ? new Date(+r.time_added * 1000) : null, tags: (r.tags || '').split('|').filter(Boolean), status: (r.status || 'unread').toLowerCase() })); }
export async function parse(list) {
  const files = await expand(list, (p) => /\.(csv|html?)$/i.test(p));
  let items = [];
  for (const { path, file } of files) { const t = await textOf(file); if (/\.csv$/i.test(path)) items.push(...readCsv(t)); else if (/Pocket|ril_export|time_added/i.test(t)) items.push(...readHtml(t)); }
  if (!items.length) return null;
  const seen = new Set(); items = items.filter((x) => (seen.has(x.url) ? false : seen.add(x.url))).sort((a, b) => (b.added || 0) - (a.added || 0));
  for (const x of items) x.site = host(x.url);
  return { items, unread: items.filter((x) => x.status === 'unread').length, archived: items.filter((x) => x.status !== 'unread').length, tags: byCount(tally(items.flatMap((x) => x.tags), (t) => t)).slice(0, 25), sites: byCount(tally(items, (x) => x.site)).slice(0, 20), perYear: byKey(tally(items.filter((x) => x.added), (x) => String(x.added.getFullYear()))) };
}
/** Netscape bookmarks file (Chrome, Edge, Firefox, Raindrop, Instapaper and most read-later apps import it); one folder per tag or status */
export function bookmarksHtml(items, by = 'status') {
  const groups = {}; for (const x of items) for (const g of by === 'tag' ? (x.tags.length ? x.tags : ['untagged']) : [x.status]) (groups[g] ||= []).push(x);
  return `<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Pocket</H1>\n<DL><p>\n` + Object.entries(groups).map(([g, xs]) => `<DT><H3>${escHtml(g)}</H3>\n<DL><p>\n` + xs.map((x) => `<DT><A HREF="${escHtml(x.url)}" ADD_DATE="${x.added ? Math.floor(x.added / 1000) : ''}" TAGS="${escHtml(x.tags.join(','))}">${escHtml(x.title)}</A>`).join('\n') + '\n</DL><p>').join('\n') + '\n</DL><p>\n';
}
/** Instapaper / Omnivore-style CSV (URL,Title,Selection,Folder,Timestamp) */
export const instapaperCsv = (items) => [['URL', 'Title', 'Selection', 'Folder', 'Timestamp'], ...items.map((x) => [x.url, x.title, '', x.status === 'unread' ? 'Unread' : 'Archive', x.added ? Math.floor(x.added / 1000) : ''])];
