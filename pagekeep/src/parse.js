// Notion exports (Markdown & CSV, or HTML): readable pages and databases without the 32-letter IDs, and a cleaned copy with working links.
import { bytesOf, decodeText, expand, base, ext, parseCsv, te } from '../vendor/util.js';
import { mdView, autoTable, overview, filesSec, asFile, htmlMd, safeHtml, top } from '../vendor/kit.js';
const ID = /[ -]?[0-9a-f]{32}(?=$|\.|_all\.|\/)/gi;
export const cleanPath = (p) => p.split('/').map((s) => s.replace(ID, '').trim() || s).join('/');
/** old path -> new path without IDs; two files that would get the same name are numbered. */
export function cleanNames(paths) {
  const used = new Set(), map = new Map();
  for (const p of paths) { let c = cleanPath(p), k = 2; const m = c.match(/^(.*?)(\.[^./]+)?$/); while (used.has(c.toLowerCase())) c = `${m[1]} (${k++})${m[2] || ''}`; used.add(c.toLowerCase()); map.set(p, c); }
  return map;
}
const join = (dir, rel) => { const out = dir ? dir.split('/') : []; for (const s of rel.split('/')) { if (s === '..') out.pop(); else if (s && s !== '.') out.push(s); } return out.join('/'); };
const relTo = (from, to) => { const a = from.split('/').slice(0, -1), b = to.split('/'); let i = 0; while (i < a.length && i < b.length - 1 && a[i] === b[i]) i++; return [...a.slice(i).map(() => '..'), ...b.slice(i)].map(encodeURIComponent).join('/').replace(/%2E%2E/gi, '..'); };
/** Point links and pictures to the new names. Returns [text, number of links changed]. */
export function fixLinks(text, path, map, html) {
  let n = 0; const dir = path.split('/').slice(0, -1).join('/');
  const swap = (u) => { if (/^[a-z]+:|^#/i.test(u)) return u; let t; try { t = decodeURIComponent(u.split('#')[0]); } catch (e) { return u; } const full = join(dir, t); if (!map.has(full)) return u; n++; return relTo(map.get(path), map.get(full)); };
  const out = html ? text.replace(/(href|src)="([^"]+)"/g, (m, a, u) => `${a}="${swap(u)}"`) : text.replace(/\]\(((?:[^()\s]|\([^()]*\))+)\)/g, (m, u) => `](${swap(u)})`);
  return [out, n];
}
export async function build(list, L) {
  const fs = (await expand(list)).filter((f) => !/(^|\/)\./.test(f.path)); if (!fs.length) return null;
  // drop the common "Export-…" and "ExportBlock-…-Part-1" folders so links between parts work
  const paths = fs.map((f) => f.path.replace(/^(?:[^/]*?(?:Export(?:Block)?-[0-9a-f-]{8,}|Part-\d+)[^/]*\/)+/i, ''));
  if (!paths.some((p) => /\.(md|csv|html?)$/i.test(p))) return null;
  const map = cleanNames(paths); const pages = [], dbs = [], files = [], cleaned = []; let links = 0;
  for (let i = 0; i < fs.length; i++) {
    const p = paths[i], b = await bytesOf(fs[i].file), e = ext(p), to = map.get(p); let data = b;
    if (e === 'md' || e === 'html' || e === 'htm') {
      const isH = e !== 'md'; const [t, n] = fixLinks(decodeText(b), p, map, isH); links += n; data = te(t);
      const title = (isH ? (t.match(/<title>([^<]*)/i) || [])[1] : (t.match(/^#\s+(.+)$/m) || [])[1]) || base(to).replace(/\.[^.]+$/, '');
      const folder = to.split('/').slice(0, -1).join('/'); const body = isH ? null : t.replace(/^\s*#\s+.+\n?/, '');
      pages.push({ title: title.trim(), sub: folder, folder, file: base(to).replace(/\.[^.]+$/, ''), ...(isH ? { html: safeHtml(t.replace(/^[\s\S]*?<body[^>]*>/i, '')), md: htmlMd(t) } : { md: body }), words: (body || htmlMd(t)).split(/\s+/).filter(Boolean).length });
      if (!isH) Object.defineProperty(pages[pages.length - 1], 'html', { enumerable: true, get: () => mdView(body, (q) => { const at = []; for (const x of [...(folder ? folder.split('/') : []), ...q.split('/')]) { if (x === '..') at.pop(); else if (x !== '.' && x) at.push(x); } const n = at.join('/'); return files.find((f) => f.name === n); }) });
    } else if (e === 'csv') { if (!/_all\.csv$/i.test(p) && paths.includes(p.replace(/\.csv$/i, '_all.csv'))) { cleaned.push([to, b]); continue; } const rows = parseCsv(decodeText(b)); if (rows.length) dbs.push({ name: base(to).replace(/(_all)?\.csv$/i, ''), head: rows[0], rows: rows.slice(1) }); }
    else files.push(asFile(to, b));
    cleaned.push([to, data]);
  }
  const save = [L('Cleaned export (.zip)', 'きれいにした書き出し（.zip）'), L('File names without IDs, links repaired', 'ファイル名の ID を消し、リンクを直したもの'), (c) => c.zipSave('Notion export clean.zip', cleaned), true];
  const renamed = [...map].filter(([a, b]) => a !== b).length;
  return { title: `${pages.length} ${L('pages', 'ページ')}`, cleaned, sections: [
    pages.length && { kind: 'items', title: L('Pages', 'ページ'), items: pages, actions: [save], listCols: [[L('Title', 'タイトル'), (x) => x.title], [L('Folder', 'フォルダー'), (x) => x.folder], [L('Words', '単語数'), (x) => x.words]] },
    ...dbs.map((d) => autoTable(d.name, d.head, d.rows)),
    filesSec(L('Files', 'ファイル'), files),
    overview(L('Overview', 'まとめ'), [[L('Pages', 'ページ'), pages.length], [L('Databases', 'データベース'), dbs.length], [L('Files and pictures', '画像・ファイル'), files.length], [L('Names cleaned', '直した名前'), renamed], [L('Links repaired', '直したリンク'), links]], [], [{ title: L('Longest pages (words)', '長いページ（単語数）'), rows: top(pages, (x) => x.title, (x) => x.words) }], { actions: [save] }),
  ] };
}
