// Reads the iCloud Photos copy from privacy.apple.com ("iCloud Photos Part 1 of N.zip"):
//   Photos/…            the photo and video files (their own dates are the download day)
//   Photos/Photo Details*.csv   imgName,fileChecksum,favorite,hidden,deleted,originalCreationDate,viewCount,importDate
//   Albums/<album>.csv   one album per file: a header ("Images", "imgName" or "imageName") and one file name per row
//   Memories/*.csv       same shape as albums (not used for folders)
import { csvObjects, parseCsv } from './csv.js';

const MON = { january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
  jan: 0, feb: 1, mar: 2, apr: 3, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };

/** "Tuesday February 4,2020 5:37 PM GMT" (Apple's style), also "February 4, 2020 17:37 GMT" and ISO -> Date */
export function appleDate(v) {
  const s = String(v ?? '').trim();
  if (!s) return null;
  let m = s.match(/([A-Za-z]{3,9})\.?\s+(\d{1,2}),\s*(\d{4})\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(AM|PM)?\s*(GMT|UTC|Z)?\s*([+-]\d{2}:?\d{2})?/i);
  if (m && MON[m[1].toLowerCase()] !== undefined) {
    let h = +m[4]; const ap = (m[7] || '').toUpperCase();
    if (ap === 'PM' && h < 12) h += 12; if (ap === 'AM' && h === 12) h = 0;
    let t = Date.UTC(+m[3], MON[m[1].toLowerCase()], +m[2], h, +m[5], +(m[6] || 0));
    if (m[9]) { const sg = m[9][0] === '-' ? -1 : 1; const hh = +m[9].slice(1, 3), mm = +m[9].replace(':', '').slice(3, 5); t -= sg * (hh * 60 + mm) * 60000; }
    return new Date(t);
  }
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) { const d = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(s) ? s : s.replace(' ', 'T') + 'Z'); return isNaN(d) ? null : d; }
  return null;
}

const yes = (v) => /^(yes|true|1)$/i.test(String(v ?? '').trim());
const base = (p) => p.split('/').pop();

export function readDetails(text) {
  return csvObjects(text).map((r) => ({
    name: (r.imgName ?? r.imageName ?? r.Images ?? '').trim(), checksum: r.fileChecksum || '', favorite: yes(r.favorite), hidden: yes(r.hidden), deleted: yes(r.deleted),
    created: appleDate(r.originalCreationDate), imported: appleDate(r.importDate),
  })).filter((r) => r.name);
}

/** An album CSV: a header line, then one file name per line. */
export function readAlbum(text) {
  const rows = parseCsv(text); if (!rows.length) return [];
  const h = rows[0].map((x) => x.trim().toLowerCase());
  let col = h.findIndex((x) => ['images', 'imgname', 'imagename', 'image name', 'filename'].includes(x));
  const start = col >= 0 ? 1 : 0; if (col < 0) col = 0;
  return rows.slice(start).map((r) => (r[col] || '').trim()).filter(Boolean);
}

export const isMedia = (p) => /\.(jpe?g|png|heic|heif|gif|webp|tiff?|dng|raw|cr2|nef|arw|mov|mp4|m4v|avi|3gp|aae)$/i.test(p);

/** side: Map(path -> Uint8Array) of the CSV files. Returns { details: Map(lowercase name -> row), albums: Map(lowercase name -> [album]) } */
export function readSide(side) {
  const td = new TextDecoder();
  const details = new Map(), albums = new Map(); let detailFiles = 0, albumNames = [];
  for (const [p, u] of side) {
    const segs = p.split('/'); const b = segs[segs.length - 1];
    if (/^Photo Details.*\.csv$/i.test(b)) { detailFiles++; for (const r of readDetails(td.decode(u))) { const k = r.name.toLowerCase(); if (!details.has(k)) details.set(k, r); } }
    else if (segs.length >= 2 && /^albums$/i.test(segs[segs.length - 2]) && /\.csv$/i.test(b)) {
      const album = b.replace(/\.csv$/i, ''); albumNames.push(album);
      for (const n of readAlbum(td.decode(u))) { const k = n.toLowerCase(); if (!albums.has(k)) albums.set(k, []); if (!albums.get(k).includes(album)) albums.get(k).push(album); }
    }
  }
  return { details, albums, detailFiles, albumNames: [...new Set(albumNames)] };
}

/** entries: [{ path, size, src }] -> items for the fixer with date/albums/flags */
export function plan(entries, info) {
  const items = [];
  for (const e of entries) {
    if (!isMedia(e.path) || /\.aae$/i.test(e.path)) continue;
    const k = base(e.path).toLowerCase();
    const d = info.details.get(k) || info.details.get(k.replace(/\(\d+\)(?=\.[^.]+$)/, '').replace(/\s+(?=\.[^.]+$)/, ''));
    items.push({ ...e, date: d ? d.created || null : null, favorite: !!d?.favorite, hidden: !!d?.hidden, deleted: !!d?.deleted, albums: info.albums.get(k) || [], matched: !!d });
  }
  return items;
}

export function summarize(items) {
  const s = { photos: 0, videos: 0, dated: 0, inAlbums: 0, favorites: 0, hidden: 0, noDate: 0 };
  for (const it of items) {
    if (/\.(mov|mp4|m4v|avi|3gp)$/i.test(it.path)) s.videos++; else s.photos++;
    if (it.date) s.dated++; else s.noDate++;
    if (it.albums.length) s.inAlbums++; if (it.favorite) s.favorites++; if (it.hidden) s.hidden++;
  }
  return s;
}

const safe = (s) => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').trim().slice(0, 100) || 'Album';
/** Where a file goes (folder prefix) and which extra copies are made. opts: { albums, favs, hiddenDir } */
export function placesOf(it, opts) {
  let main = null; const extra = [];
  if (opts.hiddenDir && it.hidden) main = 'Hidden/';
  else if (opts.hiddenDir && it.deleted) main = 'Recently Deleted/';
  else if (opts.albums && it.albums.length) { main = 'Albums/' + safe(it.albums[0]) + '/'; for (const a of it.albums.slice(1)) extra.push('Albums/' + safe(a) + '/'); }
  if (opts.favs && it.favorite) extra.push('Favourites/');
  return { main, extra };
}
