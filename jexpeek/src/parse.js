// Joplin "Export › JEX" (.jex = tar): one <id>.md per item (title, body, then "key: value" metadata, type_ 1 note, 2 notebook,
// 4 resource, 5 tag, 6 note-tag link), and resources/<id>.<ext> attachments. Notes link attachments as :/<id>.
import { bytesOf, untar, td, base, sniffType, tally, byCount, byKey, parseDate } from '../vendor/util.js';

export function readItem(text) {
  const lines = text.replace(/\r\n/g, '\n').split('\n'); const meta = {}; let i = lines.length - 1;
  while (i >= 0 && /^[a-z_]+: ?/.test(lines[i])) { const m = lines[i].match(/^([a-z_]+): ?(.*)$/); meta[m[1]] = m[2]; i--; }
  const head = lines.slice(0, i + 1);
  const type = +meta.type_;
  if (type === 1 || type === 2 || type === 4 || type === 5) { const title = head[0] || ''; const body = head.slice(2).join('\n').replace(/\n+$/, ''); return { ...meta, type, title, body }; }
  return { ...meta, type };
}
export async function parse(list) {
  const items = []; const res = {};
  for (const { path, file } of list) {
    if (!/\.jex$|\.tar$/i.test(path)) continue;
    for (const e of untar(await bytesOf(file))) {
      if (/^resources\//.test(e.path)) { res[base(e.path).replace(/\.[^.]*$/, '')] = e.data; continue; }
      if (/\.md$/.test(e.path)) items.push(readItem(td(e.data)));
    }
  }
  if (!items.length) return null;
  const by = (t) => items.filter((x) => x.type === t);
  const folders = Object.fromEntries(by(2).map((f) => [f.id, f])); const tags = Object.fromEntries(by(5).map((t) => [t.id, t.title])); const resources = Object.fromEntries(by(4).map((r) => [r.id, r]));
  const pathOf = (id) => { const out = []; let f = folders[id]; let n = 0; while (f && n++ < 20) { out.unshift(f.title); f = folders[f.parent_id]; } return out.join('/'); };
  const noteTags = {}; for (const l of by(6)) (noteTags[l.note_id] ||= []).push(tags[l.tag_id]);
  const notes = by(1).map((n) => {
    const atts = []; const seen = new Set();
    const md = n.body.replace(/(!?)\[([^\]]*)\]\(:\/([0-9a-f]{32})\)/g, (m, bang, alt, id) => { const r = resources[id]; const data = res[id]; if (!seen.has(id)) { seen.add(id); atts.push({ name: r?.title || r?.filename || id, data, type: data ? sniffType(data) || r?.mime : r?.mime, id }); } return bang ? `*[${alt || r?.title || 'image'}]*` : `[${alt}](${r?.title || id})`; });
    return { id: n.id, title: n.title || '(untitled)', md, folder: pathOf(n.parent_id), tags: (noteTags[n.id] || []).filter(Boolean), created: parseDate(n.created_time), updated: parseDate(n.updated_time), todo: n.is_todo === '1', done: n.todo_completed && n.todo_completed !== '0', atts, url: n.source_url || '', lat: +n.latitude || null, lon: +n.longitude || null };
  }).sort((a, b) => (b.updated || 0) - (a.updated || 0));
  return { notes, folders: byCount(tally(notes, (n) => n.folder || '—')), tags: byCount(tally(notes.flatMap((n) => n.tags), (x) => x)).slice(0, 20), perMonth: byKey(tally(notes.filter((n) => n.created), (n) => n.created.toISOString().slice(0, 7))).slice(-24), attCount: notes.reduce((a, n) => a + n.atts.length, 0), todos: notes.filter((n) => n.todo) };
}
