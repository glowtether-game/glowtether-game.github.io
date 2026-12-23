// Kobo e-reader database: .kobo/KoboReader.sqlite. Highlights and notes are in Bookmark (Text, Annotation, Type, DateCreated,
// ChapterProgress, Color), books and chapters in content (ContentType 6 = book, 899/9 = chapter).
import { bytesOf, expand, tally, byCount, byKey, parseDate } from '../vendor/util.js';

export function readDb(SQL, bytes) {
  const db = new SQL.Database(bytes);
  try {
    const q = (s) => { const r = db.exec(s); return r[0] ? r[0].values.map((v) => Object.fromEntries(r[0].columns.map((c, i) => [c, v[i]]))) : []; };
    const cols = q("pragma table_info('Bookmark')").map((c) => c.name); if (!cols.length) return null;
    const color = cols.includes('Color') ? 'b.Color' : 'NULL';
    const rows = q(`select b.BookmarkID id, b.VolumeID vol, b.ContentID cid, b.Text text, b.Annotation note, b.Type type, b.DateCreated created, b.ChapterProgress prog, ${color} color, coalesce(b.Hidden,'false') hidden,
      bk.Title book, bk.Attribution author, (select ch.Title from content ch where ch.ContentID = b.ContentID or ch.ContentID like b.ContentID || '%' limit 1) chapter
      from Bookmark b left join content bk on bk.ContentID = b.VolumeID and bk.ContentType = 6`);
    return rows.filter((r) => String(r.hidden) !== 'true').map((r) => ({ id: r.id, book: r.book || bookFromId(r.vol), author: r.author || '', chapter: r.chapter && r.chapter !== r.book ? r.chapter : '', text: String(r.text || '').replace(/\s+\n/g, '\n').trim(), note: String(r.note || '').trim(), kind: r.type === 'dogear' ? 'bookmark' : r.note ? 'note' : 'highlight', date: parseDate(r.created), prog: Number(r.prog) || 0, color: ['yellow', 'pink', 'blue', 'green'][Number(r.color)] || '' }));
  } finally { db.close(); }
}
/** side-loaded books have no content row: "file:///mnt/onboard/Author - Title.epub" */
export const bookFromId = (id) => decodeURIComponent(String(id || '').split('/').pop().replace(/\.(kepub\.)?epub$/i, '')) || 'Unknown book';
export function bookMd(b) {
  return b.marks.filter((m) => m.kind !== 'bookmark').map((m) => (m.chapter ? `*${m.chapter}*\n\n` : '') + (m.text ? m.text.split('\n').map((l) => '> ' + l).join('\n') : '') + (m.note ? `\n\n**Note:** ${m.note}` : '') + `\n\n<sub>${m.date ? m.date.toISOString().slice(0, 10) : ''}${m.color ? ' · ' + m.color : ''}</sub>`).join('\n\n---\n\n');
}
export async function parse(list, { sql }) {
  const files = await expand(list, (p) => /\.(sqlite|db)$/i.test(p) || /KoboReader/i.test(p));
  let marks = [];
  for (const { file } of files) { const b = await bytesOf(file); if (String.fromCharCode(...b.subarray(0, 15)) !== 'SQLite format 3') continue; const r = readDb(await sql(), b); if (r) marks.push(...r); }
  if (!marks.length) return null;
  const books = new Map();
  for (const m of marks) { const b = books.get(m.book) || { title: m.book, author: m.author, marks: [] }; books.set(m.book, b); b.marks.push(m); }
  for (const b of books.values()) b.marks.sort((x, y) => x.prog - y.prog || (x.date || 0) - (y.date || 0));
  marks = marks.sort((a, b) => (b.date || 0) - (a.date || 0));
  return { marks, books: [...books.values()].sort((a, b) => b.marks.length - a.marks.length), perYear: byKey(tally(marks.filter((m) => m.date), (m) => String(m.date.getFullYear()))), kinds: byCount(tally(marks, (m) => m.kind)) };
}
