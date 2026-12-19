// Instagram / Facebook / Messenger "Download your information" (JSON format): find the date (and place) of
// every photo and video from the JSON files that come with it. No DOM: tested in Node.

export const MEDIA_RE = /\.(jpe?g|png|gif|webp|heic|heif|avif|bmp|mp4|mov|m4v|3gp|webm)$/i;
export const VIDEO_RE = /\.(mp4|mov|m4v|3gp|webm)$/i;

const ts = (v) => { const n = Number(v); if (!n || n < 1e8) return null; return new Date(n > 1e11 ? n : n * 1000); };

/** Walks one parsed JSON file and returns [{ uri, date, geo, source }] */
export function mediaInJson(obj) {
  const out = [];
  const walk = (o, ctx) => {
    if (Array.isArray(o)) { for (const x of o) walk(x, ctx); return; }
    if (!o || typeof o !== 'object') return;
    const here = ts(o.timestamp_ms) || ts(o.timestamp) || ts(o.creation_timestamp) || ctx;
    if (typeof o.uri === 'string' && MEDIA_RE.test(o.uri.split('?')[0])) {
      const ex = [].concat(o.media_metadata?.photo_metadata?.exif_data || [], o.media_metadata?.video_metadata?.exif_data || []);
      let taken = null, geo = null;
      for (const e of ex) { if (!taken && ts(e.taken_timestamp)) taken = ts(e.taken_timestamp); if (!geo && (e.latitude || e.longitude)) geo = { lat: +e.latitude, lon: +e.longitude }; }
      const created = ts(o.creation_timestamp);
      const date = taken || created || ctx;
      if (date) out.push({ uri: o.uri.split('?')[0], date, geo, source: taken ? 'taken' : created ? 'created' : 'post' });
    }
    for (const [k, v] of Object.entries(o)) if (v && typeof v === 'object' && k !== 'media_metadata') walk(v, here);
  };
  walk(obj, null);
  return out;
}

const norm = (p) => p.replace(/\\/g, '/').replace(/^\.?\//, '').toLowerCase();
const tail = (p, n) => p.split('/').slice(-n).join('/');

/**
 * entries: [{path, size, src}] all files (paths as in the zip or folder); found: [{uri, date, geo, source}] from all JSON files.
 * Returns media items: [{...entry, date, geo, source}] (source null = no date found).
 */
export function plan(entries, found) {
  const byTail = new Map();
  for (const f of found) {
    for (const n of [3, 2]) { const k = tail(norm(f.uri), n); const cur = byTail.get(k); if (!cur || (f.source === 'taken' && cur.source !== 'taken')) byTail.set(k, f); }
  }
  const out = [];
  for (const e of entries) {
    if (!MEDIA_RE.test(e.path)) continue;
    const p = norm(e.path);
    const hit = byTail.get(tail(p, 3)) || byTail.get(tail(p, 2));
    out.push(hit ? { ...e, date: hit.date, geo: hit.geo, source: hit.source } : { ...e, date: null, geo: null, source: null });
  }
  return out;
}

export function summarize(items, dups = 0) {
  const s = { photos: 0, videos: 0, dated: 0, geo: 0, noDate: 0, dups };
  for (const it of items) { VIDEO_RE.test(it.path) ? s.videos++ : s.photos++; it.date ? s.dated++ : s.noDate++; if (it.geo) s.geo++; }
  return s;
}

/** Which service the export comes from (for the report). */
export function kindOf(paths) {
  const j = paths.join('\n').toLowerCase();
  return { instagram: /instagram|your_instagram_activity|media\/posts/.test(j), facebook: /your_facebook_activity|facebook|photos_and_videos/.test(j), messenger: /messages\/inbox/.test(j), htmlOnly: !/\.json(\n|$)/.test(j) && /\.html(\n|$)/.test(j) };
}
