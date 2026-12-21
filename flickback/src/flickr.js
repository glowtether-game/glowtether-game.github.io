// Flickr "Your Flickr data" download -> photos matched with their facts. No DOM: tested in Node.
// The download is several zips: data-download-N.zip with the photos ("<title>_<photoId>_o.jpg", older "<photoId>_<secret>_o.jpg",
// videos "<title>_<photoId>.mp4") and one account zip (<nsid>_<code>_partN.zip) with photo_<photoId>.json, albums.json and more.
// photo_<id>.json: { id, name, description, date_taken: "2019-05-04 18:22:11" (local time of the camera), geo: [{ latitude, longitude }]
//                    (millionths of a degree, as text), tags: [{ tag }], albums: [{ id, title }], date_imported }
// albums.json: { albums: [{ id, title, description, photos: ["<photoId>", …] }] }

export const MEDIA = /\.(jpe?g|png|gif|webp|heic|heif|tiff?|bmp|mp4|mov|m4v|avi|3gp|mpe?g|wmv|mts|dng|cr2|nef|arw)$/i;

/** The possible Flickr photo ids in a file name, most likely first ("<title>_<id>_o.jpg", "<id>_<secret>_o.jpg", "<title>_<id>.mp4"). */
export function photoIds(name) {
  const b = name.split('/').pop(); const out = [];
  const add = (m) => { if (m && !out.includes(m[1])) out.push(m[1]); };
  add(b.match(/_(\d{6,})_o\.[a-z0-9]+$/i));
  add(b.match(/^(\d{6,})_[0-9a-f]{6,}_o\.[a-z0-9]+$/i));
  add(b.match(/_(\d{6,})\.[a-z0-9]+$/i));
  add(b.match(/^(\d{6,})\.[a-z0-9]+$/i));
  return out;
}
export const photoIdOf = (name) => photoIds(name)[0] || '';

/** "2019-05-04 18:22:11" -> Date in local time (the camera's clock); "0000-00-00…" -> null */
export function flickrTime(s) {
  const m = String(s || '').match(/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)/);
  if (!m || +m[1] < 1900) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
}
const deg = (v) => { const x = parseFloat(v); if (!isFinite(x) || x === 0) return NaN; return Math.abs(x) > 180 ? x / 1e6 : x; };

/** photo_<id>.json -> facts */
export function readPhoto(o) {
  const g = Array.isArray(o.geo) ? o.geo[0] : o.geo;
  const lat = g ? deg(g.latitude) : NaN, lon = g ? deg(g.longitude) : NaN;
  return {
    id: String(o.id || ''), title: String(o.name || '').trim(), description: String(o.description || '').trim(),
    taken: flickrTime(o.date_taken), imported: o.date_imported ? flickrTime(o.date_imported) || (isFinite(+o.date_imported) ? new Date(+o.date_imported * 1000) : null) : null,
    geo: isFinite(lat) && isFinite(lon) ? { lat, lon } : null, tags: (o.tags || []).map((t) => (typeof t === 'string' ? t : t.tag)).filter(Boolean),
    albums: (o.albums || []).map((a) => a.title).filter(Boolean), privacy: o.privacy || '',
  };
}

/** albums.json -> Map(photoId -> [album titles]) and the list of albums */
export function readAlbums(o) {
  const by = new Map(); const list = [];
  for (const a of (o && o.albums) || []) {
    const title = String(a.title || '').trim() || 'Album ' + a.id; list.push({ id: String(a.id), title, count: (a.photos || []).length });
    for (const p of a.photos || []) { const k = String(p); if (!by.has(k)) by.set(k, []); if (!by.get(k).includes(title)) by.get(k).push(title); }
  }
  return { by, list };
}

/**
 * entries: [{ path, size, src }] of every zip/folder; side: Map(path -> Uint8Array) of the json files.
 * -> { items: [{ ...entry, id, date, geo, meta, albums }], albums, photoJson: n, matched: n }
 */
export function plan(entries, side) {
  const td = new TextDecoder(); const metas = new Map(); let albums = { by: new Map(), list: [] };
  for (const [p, u] of side) {
    const b = p.split('/').pop();
    try {
      if (/^photo_\d+\.json$/i.test(b)) { const m = readPhoto(JSON.parse(td.decode(u))); if (m.id) metas.set(m.id, m); }
      else if (/^albums(_part\d+)?\.json$/i.test(b)) { const a = readAlbums(JSON.parse(td.decode(u))); for (const [k, v] of a.by) albums.by.set(k, [...(albums.by.get(k) || []), ...v]); albums.list.push(...a.list); }
    } catch (e) { /* skip a broken file */ }
  }
  const items = []; let matched = 0;
  for (const e of entries) {
    if (!MEDIA.test(e.path)) continue;
    const ids = photoIds(e.path); const id = ids.find((x) => metas.has(x)) || ids[0] || ''; const meta = id ? metas.get(id) : null;
    if (meta) matched++;
    const inAlbums = (meta && meta.albums.length ? meta.albums : albums.by.get(id)) || [];
    items.push({ ...e, id, meta: meta || null, date: meta ? meta.taken || meta.imported : null, geo: meta ? meta.geo : null, albums: inAlbums });
  }
  return { items, albums: albums.list, photoJson: metas.size, matched };
}

export function summarize(items) {
  const s = { photos: 0, videos: 0, dated: 0, geo: 0, titled: 0, inAlbum: 0, noMatch: 0 };
  for (const it of items) {
    if (/\.(mp4|mov|m4v|avi|3gp|mpe?g|wmv|mts)$/i.test(it.path)) s.videos++; else s.photos++;
    if (it.date) s.dated++; if (it.geo) s.geo++; if (it.meta && it.meta.title) s.titled++; if (it.albums.length) s.inAlbum++; if (!it.meta) s.noMatch++;
  }
  return s;
}

/** A file name from the title: "Sunset at the beach.jpg"; keeps the original when there is no title. */
export function titleName(it) {
  const ext = (it.path.match(/\.[^./]+$/) || [''])[0].toLowerCase();
  const t = it.meta && it.meta.title ? it.meta.title : '';
  const clean = t.replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100).replace(/[. ]+$/, '');
  return clean ? clean + ext : it.path.split('/').pop();
}
export const safeFolder = (s) => String(s).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80).replace(/[. ]+$/, '') || 'Album';

/** Windows "XP" text tags (Title, Comment, Keywords) are UTF-16LE bytes ending with 0,0. */
export function xpBytes(s) { const out = []; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); out.push(c & 255, c >> 8); } out.push(0, 0); return out; }

/** Albums.csv: every photo and each album it is in (a photo can be in several albums; the zip has it once, in its first album). */
export function albumsCsv(items, nameOf) {
  const q = (v) => { const s = String(v ?? ''); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const rows = [['album', 'file', 'title', 'date taken', 'flickr id']];
  for (const it of items) for (const a of it.albums) rows.push([a, nameOf(it), it.meta ? it.meta.title : '', it.date ? it.date.toISOString() : '', it.id]);
  return '\ufeff' + rows.map((r) => r.map(q).join(',')).join('\r\n') + '\r\n';
}
