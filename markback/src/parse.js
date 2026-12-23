// Bookmarks from any browser: Netscape bookmark files (.html, exported by Chrome, Edge, Firefox, Safari, Brave, Opera),
// the Chrome / Edge "Bookmarks" file (JSON) and Firefox backups (.json / .jsonlz4 not needed). Merges files, finds duplicates
// and empty folders, and writes one clean bookmarks file.
import { textOf, expand, base, escHtml, tally, byCount } from '../vendor/util.js';

export function readNetscape(html, src) {
  // token scan instead of a DOM: browsers write <DT> without closing it, so the nesting has to come from <DL> … </DL>
  const out = []; const folders = []; const path = []; let pending = null; let dlDepth = 0; const opened = [];
  const unent = (t) => t.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n));
  const attr = (tag, n) => (tag.match(new RegExp(`\\s${n}\\s*=\\s*"([^"]*)"`, 'i')) || tag.match(new RegExp(`\\s${n}\\s*=\\s*'([^']*)'`, 'i')) || [, ''])[1];
  const re = /<h(\d)\b[^>]*>([\s\S]*?)<\/h\1>|<dl\b[^>]*>|<\/dl>|(<a\b[^>]*>)([\s\S]*?)<\/a>/gi; let m;
  while ((m = re.exec(html))) {
    const t = m[0].slice(0, 3).toLowerCase();
    if (m[2] != null && /^<h\d/i.test(m[0])) { if (dlDepth > 0) pending = unent(m[2].replace(/<[^>]+>/g, '').trim()); }
    else if (t === '<dl') { dlDepth++; opened.push(pending != null); if (pending != null) { path.push(pending); folders.push(path.join(' / ')); } pending = null; }
    else if (t === '</d') { dlDepth--; if (opened.pop()) path.pop(); }
    else if (m[3]) { const href = unent(attr(m[3], 'href')); if (!href) continue; const ad = attr(m[3], 'add_date'); out.push({ title: unent(m[4].replace(/<[^>]+>/g, '').trim()) || href, url: href, folder: path.join(' / '), added: ad ? new Date(+ad * 1000) : null, tags: unent(attr(m[3], 'tags')), src }); }
  }
  return { items: out, folders };
}
export function readChrome(j, src) {
  const out = []; const folders = []; const NAMES = { bookmark_bar: 'Bookmarks bar', other: 'Other bookmarks', synced: 'Mobile bookmarks' };
  const ts = (v) => (v ? new Date(Number(v) / 1000 - 11644473600000) : null);
  const walk = (n, path) => { if (n.type === 'url') out.push({ title: n.name || n.url, url: n.url, folder: path.join(' / '), added: ts(n.date_added), tags: '', src }); else { const p = n.name ? [...path, n.name] : path; if (n.name && path.length) folders.push(p.join(' / ')); for (const c of n.children || []) walk(c, p); } };
  for (const [k, r] of Object.entries(j.roots || {})) if (r && typeof r === 'object' && r.children) walk({ ...r, name: NAMES[k] || r.name }, []);
  return { items: out, folders };
}
export function readFirefoxJson(j, src) {
  const out = []; const folders = []; const ROOT = { menu: 'Bookmarks Menu', toolbar: 'Bookmarks Toolbar', unfiled: 'Other Bookmarks', mobile: 'Mobile Bookmarks' };
  const walk = (n, path) => { if (n.uri && !/^place:/.test(n.uri)) out.push({ title: n.title || n.uri, url: n.uri, folder: path.join(' / '), added: n.dateAdded ? new Date(n.dateAdded / 1000) : null, tags: n.tags || '', src }); else if (n.children) { const nm = ROOT[n.root?.replace(/Folder$/, '').replace('bookmarksMenu', 'menu').replace('unfiledBookmarks', 'unfiled').replace('mobile', 'mobile')] || n.title; const p = nm ? [...path, nm] : path; if (nm) folders.push(p.join(' / ')); for (const c of n.children) walk(c, p); } };
  walk(j, []); return { items: out, folders };
}
/** same page: lower-case host, no www., no trailing slash, no #fragment, no utm_ parameters */
export function normUrl(u) { try { const x = new URL(u); x.hash = ''; for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid|mc_|ref$)/i.test(k)) x.searchParams.delete(k); let s = x.protocol.replace('https:', 'http:') + '//' + x.host.toLowerCase().replace(/^www\./, '') + x.pathname.replace(/\/+$/, '') + (x.search || ''); return s; } catch (e) { return String(u).trim().toLowerCase(); } }
export async function parse(list) {
  const files = await expand(list, (p) => /\.(html?|json)$/i.test(p) || /(^|\/)Bookmarks$/i.test(p));
  const items = []; const folders = [];
  for (const { path, file } of files) { const t = await textOf(file); const src = base(path); let r = null;
    if (/NETSCAPE-Bookmark|<DL>/i.test(t.slice(0, 4000))) r = readNetscape(t, src);
    else { try { const j = JSON.parse(t); r = j.roots ? readChrome(j, src) : j.children ? readFirefoxJson(j, src) : null; } catch (e) {} }
    if (r) { items.push(...r.items); folders.push(...r.folders.map((f) => ({ path: f, src }))); } }
  if (!items.length) return null;
  const groups = new Map(); for (const it of items) { const k = normUrl(it.url); it.key = k; (groups.get(k) || groups.set(k, []).get(k)).push(it); }
  const dups = [...groups.values()].filter((g) => g.length > 1);
  const used = new Set(items.map((i) => i.folder)); const empty = [...new Set(folders.map((f) => f.path))].filter((f) => ![...used].some((u) => u === f || u.startsWith(f + ' / ')));
  const unique = [...groups.values()].map((g) => g.slice().sort((a, b) => (a.added || Infinity) - (b.added || Infinity))[0]);
  const nonWeb = items.filter((i) => !/^https?:/i.test(i.url));
  return { items, unique, dups, empty, nonWeb, files: byCount(tally(items, (i) => i.src)), hosts: byCount(tally(items, (i) => { try { return new URL(i.url).host.replace(/^www\./, ''); } catch (e) { return ''; } })).slice(0, 20), folderCount: byCount(tally(items, (i) => i.folder || '—')).slice(0, 25) };
}
/** one Netscape file; with merge=true one folder per source file at the top */
export function bookmarksHtml(items, { bySource = false } = {}) {
  const tree = { kids: {}, items: [] };
  for (const b of items) { let n = tree; const parts = [...(bySource ? [b.src] : []), ...(b.folder || '').split(' / ').filter(Boolean)]; for (const p of parts) n = n.kids[p] ||= { kids: {}, items: [] }; n.items.push(b); }
  const w = (n, ind) => Object.entries(n.kids).map(([k, c]) => `${ind}<DT><H3>${escHtml(k)}</H3>\n${ind}<DL><p>\n${w(c, ind + '    ')}${ind}</DL><p>\n`).join('') + n.items.map((b) => `${ind}<DT><A HREF="${escHtml(b.url)}"${b.added ? ` ADD_DATE="${Math.floor(b.added / 1000)}"` : ''}${b.tags ? ` TAGS="${escHtml(b.tags)}"` : ''}>${escHtml(b.title)}</A>\n`).join('');
  return `<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n${w(tree, '    ')}</DL><p>\n`;
}
