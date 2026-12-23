// OPML files from RSS readers and podcast apps, and YouTube subscriptions.csv (Google Takeout) turned into feeds.
import { textOf, expand, base, parseXml, first, kids, escHtml, csvObjects, pick } from '../vendor/util.js';
import { table, col, overview, top } from '../vendor/kit.js';
export const keyOf = (u) => u.trim().toLowerCase().replace(/^https?:\/\/(www\.)?/, '').replace(/\/+$/, '');
export function readOpml(text) {
  const doc = parseXml(text); const b = first(doc, 'body'); if (!b) return null; const feeds = [], lines = [];
  const walk = (n, folder, d) => kids(n, 'outline').forEach((o) => { const a = {}; for (const [k, v] of Object.entries(o.attrs)) a[k.toLowerCase()] = v; const t = a.title || a.text || ''; if (a.xmlurl) feeds.push({ title: t || a.xmlurl, folder: folder.join(' / '), xml: a.xmlurl, site: a.htmlurl || '', type: a.type || 'rss', desc: a.description || '' }); else lines.push({ d, t, note: a._note || '', kids: kids(o, 'outline').length }); walk(o, a.xmlurl ? folder : [...folder, t], d + 1); });
  walk(b, [], 0); return { title: first(doc, 'title') ? first(doc, 'title').kids.join('') : '', feeds, lines };
}
export const writeOpml = (feeds, title = 'Feeds') => { const g = new Map(); for (const f of feeds) { if (!g.has(f.folder)) g.set(f.folder, []); g.get(f.folder).push(f); } const o = (f) => `<outline type="rss" text="${escHtml(f.title)}" title="${escHtml(f.title)}" xmlUrl="${escHtml(f.xml)}"${f.site ? ` htmlUrl="${escHtml(f.site)}"` : ''}/>`; return `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n<head><title>${escHtml(title)}</title></head>\n<body>\n${[...g].map(([k, v]) => (k ? `<outline text="${escHtml(k)}" title="${escHtml(k)}">\n${v.map((f) => '  ' + o(f)).join('\n')}\n</outline>` : v.map(o).join('\n'))).join('\n')}\n</body>\n</opml>\n`; };
export async function build(list, L) {
  const feeds = [], lines = []; let title = '', n = 0;
  for (const { path, file } of await expand(list, (p) => /\.(opml|xml|csv)$/i.test(p))) {
    const t = await textOf(file);
    if (/\.csv$/i.test(path)) { const { rows } = csvObjects(t, ['Channel Id', 'Channel URL', 'チャンネル ID']); let hit = 0; for (const r of rows) { const v = Object.values(r); const id = v.map(String).find((x) => /^UC[\w-]{22}$/.test(x)) || (String(v.find((x) => /\/channel\/UC/.test(x)) || '').match(/UC[\w-]{22}/) || [])[0]; if (!id) continue; hit++; feeds.push({ title: pick(r, 'Channel Title', 'チャンネルのタイトル', 'チャンネル名') || v[2] || id, folder: 'YouTube', xml: `https://www.youtube.com/feeds/videos.xml?channel_id=${id}`, site: `https://www.youtube.com/channel/${id}`, type: 'youtube', desc: '', file: base(path) }); } if (hit) n++; continue; }
    const o = readOpml(t); if (!o) continue; n++; title ||= o.title; feeds.push(...o.feeds.map((f) => ({ ...f, file: base(path) }))); lines.push(...o.lines.map((x) => ({ ...x, file: base(path) })));
  }
  if (!feeds.length && !lines.length) return null;
  const seen = new Map(); for (const f of feeds) { const k = keyOf(f.xml); f.dup = seen.has(k); if (!f.dup) seen.set(k, f); try { f.host = new URL(f.xml).hostname.replace(/^www\./, ''); } catch (e) { f.host = ''; } }
  const clean = feeds.filter((f) => !f.dup).sort((a, b) => a.folder.localeCompare(b.folder) || a.title.localeCompare(b.title));
  const acts = [[L('One clean OPML file (.opml)', '1 つのきれいな OPML（.opml）'), L('Every file merged, duplicates left out, sorted', 'すべてをまとめ、重複を除いて並べ替え'), (c) => c.save('feeds.opml', writeOpml(clean, title || 'Feeds')), true], [L('Feed addresses as text (.txt)', 'フィードのアドレスをテキストで（.txt）'), '', (c) => c.save('feeds.txt', clean.map((f) => f.xml).join('\r\n')), true]];
  const outline = lines.map((x) => '  '.repeat(x.d) + '- ' + x.t + (x.note ? `\n${'  '.repeat(x.d + 1)}${x.note}` : '')).join('\n');
  return { title: title || `${clean.length} ${L('feeds', 'フィード')}`, clean, sections: [
    feeds.length && table(L('Feeds', 'フィード'), [col('title', L('Name', '名前')), col('folder', L('Folder', 'フォルダー')), col('xml', L('Feed address', 'フィードのアドレス')), col('site', L('Website', 'サイト')), col('dupL', L('Duplicate', '重複')), col('file', L('File', 'ファイル'))], feeds.map((f) => ({ ...f, dupL: f.dup ? L('yes', 'あり') : '' })), { actions: acts }),
    !feeds.length && lines.length && { kind: 'items', title: L('Outline', 'アウトライン'), items: [{ title: title || L('Outline', 'アウトライン'), text: outline, md: undefined }] },
    overview(L('Overview', 'まとめ'), [[L('Files', 'ファイル'), n], [L('Feeds', 'フィード'), clean.length], [L('Duplicates', '重複'), feeds.length - clean.length], [L('Folders', 'フォルダー'), new Set(feeds.map((f) => f.folder).filter(Boolean)).size], [L('Outline lines', 'アウトラインの行'), lines.length]], [], [{ title: L('Folders', 'フォルダー'), rows: top(clean, (f) => f.folder) }, { title: L('Sites', 'サイト'), rows: top(clean, (f) => f.host) }], feeds.length ? { actions: acts } : {}),
  ] };
}
