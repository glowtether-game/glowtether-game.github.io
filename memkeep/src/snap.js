// Snapchat "My Data" export: match the Memories files with memories_history.json (date, place). No DOM: tested in Node.

export const MEDIA_RE = /\.(jpe?g|png|mp4|mov|webp)$/i;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

export function parseDate(s) {
  const m = String(s || '').match(/(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)/);
  return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])) : null;
}
export function parseLocation(s) {
  const m = String(s || '').match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
  if (!m) return null; const lat = +m[1], lon = +m[2];
  return (lat || lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}
export function midOf(link) { const m = String(link || '').match(/[?&]mid=([^&]+)/i); if (m) return decodeURIComponent(m[1]).toLowerCase(); const u = String(link || '').match(UUID); return u ? u[0].toLowerCase() : ''; }

/** memories_history.json -> Map(mid -> {date, geo, type}) and a list for date-only matching. */
export function readHistory(obj) {
  const list = obj?.['Saved Media'] || obj?.saved_media || (Array.isArray(obj) ? obj : []);
  const byMid = new Map(), all = [];
  for (const x of list) {
    const r = { date: parseDate(x.Date || x.date), geo: parseLocation(x.Location || x.location), type: /video/i.test(x['Media Type'] || x.media_type || '') ? 'video' : 'image', mid: midOf(x['Download Link'] || x['Media Download Url'] || x.download_link || '') };
    if (r.mid) byMid.set(r.mid, r);
    all.push(r);
  }
  return { byMid, all };
}

/** "2024-05-08_<uuid>-main.jpg" -> { day, mid, part: 'main'|'overlay'|'' } */
export function nameInfo(path) {
  const b = path.split('/').pop();
  const day = (b.match(/^(\d{4})-(\d\d)-(\d\d)/) || []).slice(1);
  const mid = (b.match(UUID) || [''])[0].toLowerCase();
  const part = /-overlay\./i.test(b) ? 'overlay' : /-main\./i.test(b) ? 'main' : '';
  return { day: day.length ? day.join('-') : '', mid, part, base: b };
}

/**
 * entries: [{path, size, src}] (Memories media files and others). history from readHistory (may be empty).
 * Returns items [{...entry, date, geo, source:'json'|'name'|null, part, mid, overlayOf?}] for the media files under memories/ (or with a Memories name).
 */
export function plan(entries, history) {
  const out = [];
  for (const e of entries) {
    if (!MEDIA_RE.test(e.path)) continue;
    const ni = nameInfo(e.path);
    const isMem = /(^|\/)memories\//i.test(e.path) || ni.mid || ni.day;
    if (!isMem) continue;
    const h = ni.mid && history.byMid.get(ni.mid);
    let date = null, geo = null, source = null;
    if (h && h.date) { date = h.date; geo = h.geo; source = 'json'; }
    else if (ni.day) { const [y, m, d] = ni.day.split('-').map(Number); date = new Date(y, m - 1, d, 12, 0, 0); source = 'name'; }
    out.push({ ...e, date, geo, source, part: ni.part, mid: ni.mid });
  }
  // pair overlays with their main file
  const mains = new Map(out.filter((x) => x.part === 'main' && x.mid).map((x) => [x.mid, x]));
  for (const x of out) if (x.part === 'overlay' && mains.has(x.mid)) { x.overlayOf = mains.get(x.mid).path; mains.get(x.mid).overlay = x.path; }
  return out;
}

export function summarize(items) {
  const s = { photos: 0, videos: 0, json: 0, name: 0, none: 0, geo: 0, overlays: 0 };
  for (const x of items) {
    if (x.part === 'overlay') { s.overlays++; continue; }
    /\.(mp4|mov)$/i.test(x.path) ? s.videos++ : s.photos++;
    x.source === 'json' ? s.json++ : x.source === 'name' ? s.name++ : s.none++;
    if (x.geo) s.geo++;
  }
  return s;
}
