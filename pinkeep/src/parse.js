// Google Takeout "Maps (your places)": Saved Places.json and Labeled places.json (GeoJSON), and "Saved/<list>.csv"
// (Title, Note, URL, Tags, Comment – no coordinates; they are read from the link when it has them).
import { textOf, csvObjects, expand, base, tally, byCount, parseDate } from '../vendor/util.js';

/** coordinates from a Google Maps link: ?q=lat,lon, /search/lat,lon, /@lat,lon, !3dLAT!4dLON */
export function coordsOf(url) {
  const s = decodeURIComponent(String(url || '')); let m;
  if ((m = s.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/))) return [+m[2], +m[1]];
  if ((m = s.match(/(?:[?&]q=|\/search\/|\/place\/|@)(-?\d{1,2}\.\d+),\s*\+?(-?\d{1,3}\.\d+)/))) return [+m[2], +m[1]];
  return null;
}
export function readGeo(j, list) {
  return (j.features || []).map((f) => {
    const p = f.properties || {}; const loc = p.location || p.Location || {}; let c = f.geometry?.coordinates;
    if (!c || (c[0] === 0 && c[1] === 0)) c = coordsOf(p.google_maps_url || p['Google Maps URL']) || null;
    return { name: loc.name || p.name || p.Title || loc.address || p.address || '(place)', address: loc.address || p.address || '', country: loc.country_code || '', list, note: p.Comment || p.comment || '', url: p.google_maps_url || p['Google Maps URL'] || '', date: parseDate(p.date || p.Published), lon: c ? +c[0] : null, lat: c ? +c[1] : null };
  });
}
export function readList(text, list) {
  return csvObjects(text, ['Title', 'URL']).rows.filter((r) => r.Title || r.URL).map((r) => { const c = coordsOf(r.URL); return { name: r.Title || '(place)', address: '', country: '', list, note: [r.Note, r.Comment].filter(Boolean).join(' · '), tags: r.Tags || '', url: r.URL || '', date: null, lon: c ? c[0] : null, lat: c ? c[1] : null }; });
}
export async function parse(list) {
  const files = await expand(list, (p) => /\.(json|csv)$/i.test(p));
  const places = [];
  for (const { path, file } of files) {
    const nm = base(path).replace(/\.(json|csv)$/i, '');
    if (/\.json$/i.test(path)) { try { const j = JSON.parse(await textOf(file)); if (j.type === 'FeatureCollection') places.push(...readGeo(j, /labeled/i.test(nm) ? 'Labeled' : nm)); } catch (e) {} }
    else if (/saved|maps/i.test(path) || true) { const t = await textOf(file); if (/^\ufeff?Title,/m.test(t.slice(0, 200))) places.push(...readList(t, nm)); }
  }
  if (!places.length) return null;
  return { places, mapped: places.filter((p) => p.lat != null), lists: byCount(tally(places, (p) => p.list)), countries: byCount(tally(places.filter((p) => p.country), (p) => p.country)) };
}
