// Bear backups (.bear2bk, .bearbk) and TextBundle / TextPack files.
import { bytesOf, textOf, expand, base, parseDate, ymdhm, tally, byCount } from '../vendor/util.js';
import { mdView, asZip, overview, asFile, months } from '../vendor/kit.js';
/** Bear tags: #tag, #tag/sub, #two words# (not headings, not inside code). */
export function tagsOf(md) {
  const t = md.replace(/```[\s\S]*?```/g, '').replace(/`[^`]*`/g, '').replace(/\]\([^)]*\)/g, ']'); const out = new Set();
  for (const m of t.matchAll(/(^|\s)#([^\s#](?:[^#\n]*[^\s#])?)#(?=\s|$|[.,;:!?)])/g)) if (/\s/.test(m[2])) out.add(m[2]);
  const rest = t.replace(/(^|\s)#([^\s#](?:[^#\n]*[^\s#])?)#(?=\s|$)/g, (m, a, b) => (/\s/.test(b) ? a : m));
  for (const m of rest.matchAll(/(^|\s)#([\p{L}\p{N}_][\p{L}\p{N}_\-/.&]*)/gu)) if (!/^\d+$/.test(m[2])) out.add(m[2].replace(/[./]$/, ''));
  return [...out];
}
export async function build(list, L) {
  const fs = await expand(asZip(list, /\.(bear2bk|bearbk|textpack)$/i)); const g = new Map();
  for (const { path, file } of fs) { const m = path.match(/^(.*?\.(?:textbundle|textpack))(?:\.zip)?\/(?:[^/]+\.textbundle\/)?(.+)$/i); if (!m) continue; if (!g.has(m[1])) g.set(m[1], { path: m[1], assets: [] }); const n = g.get(m[1]);
    if (/^text\.[a-z]+$|^[^/]+\.(md|markdown|txt)$/i.test(m[2])) n.text = await textOf(file); else if (/^info\.json$/i.test(m[2])) { try { n.info = JSON.parse(await textOf(file)); } catch (e) { n.info = {}; } } else if (/^assets\/.+/i.test(m[2])) n.assets.push(asFile(m[2].replace(/^assets\//i, ''), await bytesOf(file))); }
  const notes = [...g.values()].filter((n) => n.text != null).map((n) => {
    const b = Object.values(n.info || {}).find((v) => v && typeof v === 'object' && ('modificationDate' in v || 'uniqueIdentifier' in v)) || {}; const name = base(n.path).replace(/\.[^.]+$/, '');
    const title = ((n.text.match(/^#\s+(.+)$/m) || [])[1] || name).trim(); const locked = !!(b.encrypted || b.locked) && !n.text.trim();
    const created = parseDate(b.creationDate), modified = parseDate(b.modificationDate); const tags = tagsOf(n.text);
    const state = b.trashed ? L('Trash', 'ゴミ箱') : b.archived ? L('Archived', 'アーカイブ') : '';
    const inText = (a) => { const b = (a.name || '').split('/').pop(); return n.text.includes(`/${b})`) || n.text.includes(`/${encodeURIComponent(b)})`) || n.text.includes(`(${b})`); }; const o = { title, file: name, md: locked ? L('*This note is locked in Bear, so its text is not in the backup.*', '*Bear でロックされているノートのため、本文はバックアップに入っていません。*') : n.text.replace(/^\s*#\s+.+\n?/, ''), raw: n.text, assets: n.assets, tags, created, modified, locked, state, sub: [modified && ymdhm(modified), tags.map((t) => '#' + t).join(' '), state].filter(Boolean).join(' · '), meta: [[L('Created', '作成'), ymdhm(created) || '—'], [L('Modified', '更新'), ymdhm(modified) || '—'], ...(tags.length ? [[L('Tags', 'タグ'), tags.join(', ')]] : []), ...(state ? [[L('State', '状態'), state]] : [])], images: n.assets.filter((a) => /^image\//.test(a.type) && !inText(a)), files: n.assets.filter((a) => !/^image\//.test(a.type) || inText(a)) }; Object.defineProperty(o, 'html', { enumerable: true, get: () => mdView(o.md, (q) => n.assets.find((a) => (a.name || '').split('/').pop() === q.split('/').pop())) }); return o;
  });
  if (!notes.length) return null; notes.sort((a, b) => (b.modified || 0) - (a.modified || 0));
  const fm = (n) => `---\ntitle: ${JSON.stringify(n.title)}\n${n.created ? `created: ${n.created.toISOString()}\n` : ''}${n.modified ? `updated: ${n.modified.toISOString()}\n` : ''}${n.tags.length ? `tags: [${n.tags.map((t) => JSON.stringify(t.replace(/\s+/g, '-'))).join(', ')}]\n` : ''}---\n\n`;
  const all = () => notes.flatMap((n) => [[n.file + '.md', fm(n) + n.raw.replace(/\]\(assets\//g, `](${encodeURIComponent(n.file)}_assets/`)], ...n.assets.map((a) => [`${n.file}_assets/${a.name}`, a.data])]);
  return { title: `${notes.length} ${L('notes', 'ノート')}`, all, sections: [
    { kind: 'items', title: L('Notes', 'ノート'), items: notes, listCols: [[L('Title', 'タイトル'), (n) => n.title], [L('Created', '作成'), (n) => ymdhm(n.created)], [L('Modified', '更新'), (n) => ymdhm(n.modified)], [L('Tags', 'タグ'), (n) => n.tags.join(', ')], [L('State', '状態'), (n) => n.state]], actions: [[L('All notes with pictures for Obsidian (.zip)', 'すべてのノートを画像つきで Obsidian 用に（.zip）'), L('Markdown with dates and tags on top', '日付とタグを先頭に入れた Markdown'), (c) => c.zipSave('Bear notes.zip', all()), true]] },
    overview(L('Overview', 'まとめ'), [[L('Notes', 'ノート'), notes.length], [L('Pictures and files', '画像・ファイル'), notes.reduce((a, n) => a + n.assets.length, 0)], [L('Tags', 'タグ'), new Set(notes.flatMap((n) => n.tags)).size], [L('Locked notes', 'ロックされたノート'), notes.filter((n) => n.locked).length]], [{ title: L('Notes by month', '月ごとのノート'), data: months(notes, (n) => n.created) }], [{ title: L('Tags', 'タグ'), rows: byCount(tally(notes.flatMap((n) => n.tags), (t) => t)).slice(0, 20) }]),
  ] };
}
