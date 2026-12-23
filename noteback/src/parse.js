// Apple / iCloud Notes from privacy.apple.com ("iCloud Notes.zip"): one folder per note with a .txt file and its attachments,
// plus CSV lists with the dates. Also single .txt / .html / .md notes in folders.
import { bytesOf, textOf, expand, base, ext, csvObjects, pick, parseDate, ymdhm, norm } from '../vendor/util.js';
import { overview, asFile, months, top, safeHtml, htmlMd } from '../vendor/kit.js';
const STAMP = /[-_ ](\d{4}-\d{2}-\d{2}T\d{2}[:_-]\d{2}[:_-]\d{2}Z?)$/;
export async function build(list, L) {
  const fs = (await expand(list)).filter((f) => !/(^|\/)\./.test(f.path)); const info = new Map(); const dirs = new Map();
  for (const { path, file } of fs) if (/\.csv$/i.test(path)) { const { rows } = csvObjects(await textOf(file), ['Title', 'Note Title', 'Name']); for (const r of rows) { const t = pick(r, 'Title', 'Note Title', 'Name'); if (t) info.set(norm(t), { created: parseDate(pick(r, 'Created On', 'Created', 'Creation Date')), modified: parseDate(pick(r, 'Modified On', 'Modified', 'Modification Date', 'Last Modified')), pinned: /yes|true|1/i.test(pick(r, 'Pinned')), deleted: /yes|true|1/i.test(pick(r, 'Deleted', 'Recently Deleted')) }); } }
  for (const f of fs) { const d = f.path.split('/').slice(0, -1).join('/'); if (!dirs.has(d)) dirs.set(d, []); dirs.get(d).push(f); }
  const notes = []; let loose = 0;
  for (const [dir, files] of dirs) {
    const texts = files.filter((f) => /^(txt|html?|md)$/.test(ext(f.path))); const others = files.filter((f) => !texts.includes(f) && ext(f.path) !== 'csv'); if (!texts.length) { loose += others.length; continue; }
    for (const f of texts) {
      const raw = await textOf(f.file); const isH = /^html?$/.test(ext(f.path)); let name = base(f.path).replace(/\.[^.]+$/, ''); const st = name.match(STAMP); if (st) name = name.replace(STAMP, '');
      const own = texts.length === 1 && norm(base(dir).replace(STAMP, '')) === norm(name); const folder = (own ? dir.split('/').slice(0, -1) : dir.split('/')).filter((s) => s && !/^(icloud )?notes(\.zip)?$|^icloud notes|part \d+ of \d+/i.test(s)).join('/');
      const lines = raw.split(/\r?\n/); const title = (isH ? '' : (lines.find((l) => l.trim()) || '').trim().slice(0, 90)) || name; const m = info.get(norm(name)) || info.get(norm(title)) || {};
      const att = []; if (own || texts.length === 1) for (const o of others) att.push(asFile(base(o.path), await bytesOf(o.file)));
      const created = m.created || null, modified = m.modified || (st ? parseDate(st[1].replace(/T(\d\d)[_-](\d\d)[_-](\d\d)/, 'T$1:$2:$3')) : null) || (f.file.lastModified ? new Date(f.file.lastModified) : null);
      const body = isH ? htmlMd(raw) : raw.replace(/\ufffc/g, '').replace(/^\s*[^\n]*\n?/, (x) => (x.trim().slice(0, 90) === title ? '' : x));
      notes.push({ title, file: name, folder, text: isH ? undefined : body, ...(isH ? { html: safeHtml(raw), md: body } : {}), created, modified, pinned: !!m.pinned, deleted: !!m.deleted, images: att.filter((a) => /^image\/(png|jpeg|gif|webp)/.test(a.type)), files: att.filter((a) => !/^image\/(png|jpeg|gif|webp)/.test(a.type)), att, sub: [modified && ymdhm(modified), folder, m.pinned && L('Pinned', 'ピン留め'), m.deleted && L('Deleted', '削除済み')].filter(Boolean).join(' · '), meta: [[L('Folder', 'フォルダー'), folder || '—'], [L('Created', '作成'), ymdhm(created) || '—'], [L('Modified', '更新'), ymdhm(modified) || '—']] });
    }
  }
  if (!notes.length) return null; notes.sort((a, b) => (b.modified || 0) - (a.modified || 0));
  const all = () => notes.flatMap((n) => { const p = n.folder ? n.folder + '/' : ''; return [[p + n.file + '.md', `---\ntitle: ${JSON.stringify(n.title)}\n${n.created ? `created: ${n.created.toISOString()}\n` : ''}${n.modified ? `updated: ${n.modified.toISOString()}\n` : ''}---\n\n# ${n.title}\n\n${n.md ?? n.text.replace(/\n(?=[^\n])/g, '  \n')}\n${n.att.map((a) => `\n${/^image\//.test(a.type) ? '!' : ''}[${a.name}](${encodeURIComponent(n.file)}_files/${encodeURIComponent(a.name)})`).join('\n')}\n`], ...n.att.map((a) => [`${p}${n.file}_files/${a.name}`, a.data])]; });
  return { title: `${notes.length} ${L('notes', 'メモ')}`, all, sections: [
    { kind: 'items', title: L('Notes', 'メモ'), items: notes, listCols: [[L('Title', 'タイトル'), (n) => n.title], [L('Folder', 'フォルダー'), (n) => n.folder], [L('Created', '作成'), (n) => ymdhm(n.created)], [L('Modified', '更新'), (n) => ymdhm(n.modified)]], actions: [[L('All notes with attachments as Markdown (.zip)', 'すべてのメモを添付つきの Markdown で（.zip）'), L('Folders are kept; for Obsidian, Notion and others', 'フォルダーはそのまま。Obsidian・Notion など用'), (c) => c.zipSave('Apple Notes.zip', all()), true]] },
    overview(L('Overview', 'まとめ'), [[L('Notes', 'メモ'), notes.length], [L('Folders', 'フォルダー'), new Set(notes.map((n) => n.folder).filter(Boolean)).size], [L('Attachments', '添付'), notes.reduce((a, n) => a + n.att.length, 0) + loose]], [{ title: L('Notes by month (last change)', '月ごとのメモ（更新日）'), data: months(notes, (n) => n.modified) }], [{ title: L('Folders', 'フォルダー'), rows: top(notes, (n) => n.folder) }]),
  ] };
}
