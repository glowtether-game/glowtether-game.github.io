// Windows Sticky Notes (the classic app, version 3.x and later) keeps every note in
//   %LOCALAPPDATA%\Packages\Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe\LocalState\plum.sqlite
// Table "Note": Text, Theme, CreatedAt, UpdatedAt, DeletedAt (.NET ticks), Id, IsOpen, WindowPosition, …
// Text is one paragraph per line, each line starting with "\id=<guid> ". Recent changes can still be in plum.sqlite-wal.

/** .NET ticks (100 ns since 0001-01-01) -> Date. Also accepts Unix ms/s. */
export function ticks(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = typeof v === 'bigint' ? Number(v) : Number(v);
  if (!isFinite(n) || n <= 0) return null;
  if (n > 1e17) return new Date((n - 621355968000000000) / 10000);
  if (n > 1e12) return new Date(n);
  if (n > 1e9) return new Date(n * 1000);
  return null;
}

/** The note text without the "\id=…" paragraph marks. Lines that are only marks become empty lines. */
export function noteText(raw) {
  return String(raw || '').replace(/\r\n?/g, '\n').split('\n').map((l) => l.replace(/^\\id=[0-9a-fA-F-]{36}\s?/, '')).join('\n').replace(/\n+$/, '');
}

export const THEMES = { Yellow: '#fff7d1', Green: '#e4f9e0', Pink: '#ffe4f1', Purple: '#f2e6ff', Blue: '#e2f1ff', Gray: '#f3f2f1', Charcoal: '#7a7574', White: '#ffffff' };

/** rows from "SELECT * FROM Note" -> notes for the notes viewer */
export function readNotes(rows) {
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  return rows.map((r, i) => {
    const text = noteText(r.Text);
    const lines = text.split('\n');
    const title = (lines.find((l) => l.trim()) || '').trim().slice(0, 80);
    const html = lines.map((l) => {
      const m = l.match(/^\s*[•●▪-]\s+(.*)$/);
      return m ? `<ul><li>${esc(m[1])}</li></ul>` : l.trim() ? `<p>${esc(l)}</p>` : '<p><br></p>';
    }).join('').replace(/<\/ul><ul>/g, '');
    const theme = r.Theme || 'Yellow';
    const deleted = !!ticks(r.DeletedAt);
    return { id: r.Id || 'note-' + i, title, html, text, created: ticks(r.CreatedAt), updated: ticks(r.UpdatedAt) || ticks(r.CreatedAt),
      tags: [theme], pinned: false, archived: false, trashed: deleted, color: theme, attachments: [], open: !!Number(r.IsOpen || 0) };
  }).filter((n) => n.text.trim() || n.trashed);
}

// ---------- the write-ahead log (plum.sqlite-wal) ----------
function walSum(u8, off, len, s1, s2, big) {
  const dv = new DataView(u8.buffer, u8.byteOffset);
  for (let i = off; i < off + len; i += 8) {
    s1 = (s1 + dv.getUint32(i, !big) + s2) >>> 0;
    s2 = (s2 + dv.getUint32(i + 4, !big) + s1) >>> 0;
  }
  return [s1, s2];
}

/**
 * Puts the committed pages of a -wal file into the database bytes, like SQLite does when it opens the database.
 * Returns { bytes, frames } – frames = number of pages applied (0 if the wal does not belong to this database or is empty).
 */
export function applyWal(db, wal) {
  const out = { bytes: db, frames: 0 };
  if (!wal || wal.length < 32) return out;
  const dv = new DataView(wal.buffer, wal.byteOffset, wal.byteLength);
  const magic = dv.getUint32(0, false);
  if (magic !== 0x377f0682 && magic !== 0x377f0683) return out;
  const big = magic === 0x377f0683;
  const page = dv.getUint32(8, false) || 65536;
  const salt1 = dv.getUint32(16, false), salt2 = dv.getUint32(20, false);
  let [s1, s2] = walSum(wal, 0, 24, 0, 0, big);
  if (s1 !== dv.getUint32(24, false) || s2 !== dv.getUint32(28, false)) return out;
  const frames = []; let lastCommit = -1, size = 0;
  for (let off = 32; off + 24 + page <= wal.length; off += 24 + page) {
    if (dv.getUint32(off + 8, false) !== salt1 || dv.getUint32(off + 12, false) !== salt2) break;
    [s1, s2] = walSum(wal, off, 8, s1, s2, big);
    [s1, s2] = walSum(wal, off + 24, page, s1, s2, big);
    if (s1 !== dv.getUint32(off + 16, false) || s2 !== dv.getUint32(off + 20, false)) break;
    frames.push([dv.getUint32(off, false), off + 24]);
    const commit = dv.getUint32(off + 4, false);
    if (commit) { lastCommit = frames.length - 1; size = commit; }
  }
  if (lastCommit < 0) return out;
  const res = new Uint8Array(size * page);
  res.set(db.subarray(0, Math.min(db.length, res.length)));
  for (let i = 0; i <= lastCommit; i++) { const [pg, at] = frames[i]; res.set(wal.subarray(at, at + page), (pg - 1) * page); }
  return { bytes: res, frames: lastCommit + 1 };
}

/** A database in WAL mode says so in its header (bytes 18/19 = 2). Set it back to 1 so it opens on its own. */
export function noWalHeader(u8) {
  if (u8.length > 20 && u8[18] === 2 && u8[19] === 2) { const c = new Uint8Array(u8); c[18] = 1; c[19] = 1; return c; }
  return u8;
}
