// Day One "Export › JSON" zip: <Journal>.json ({ metadata, entries[] }) + photos/<md5>.<type> (+ videos/, audios/, pdfs/).
import { textOf, bytesOf, expand, base, sniffType, tally, byCount, byKey, parseDate } from '../vendor/util.js';

/** Day One escapes Markdown characters (\. \- \!) and links photos as ![](dayone-moment://<identifier>) */
export function cleanText(t) { return String(t || '').replace(/!\[\]\(dayone-moment:\/\/[0-9A-F]+\)/gi, '').replace(/\\([\\`*_{}\[\]()#+\-.!>|~])/g, '$1').replace(/\n{3,}/g, '\n\n').trim(); }
export const titleOf = (t) => (cleanText(t).split('\n').find((l) => l.trim()) || '').replace(/^#+\s*/, '').slice(0, 90);
export async function parse(list) {
  const files = await expand(list, (p) => /\.json$/i.test(p) || /(^|\/)(photos|videos|audios|pdfs)\//i.test(p));
  const media = {}; const journals = [];
  for (const { path, file } of files) {
    if (/(^|\/)(photos|videos|audios|pdfs)\//i.test(path)) { media[base(path).replace(/\.[^.]+$/, '').toLowerCase()] = file; continue; }
    try { const j = JSON.parse(await textOf(file)); if (Array.isArray(j.entries)) journals.push({ name: base(path).replace(/\.json$/i, ''), entries: j.entries }); } catch (e) {}
  }
  if (!journals.length) return null;
  const entries = [];
  for (const jn of journals) for (const e of jn.entries) {
    const photos = [];
    for (const p of e.photos || []) { const f = media[String(p.md5 || '').toLowerCase()]; if (f) { const data = await bytesOf(f); photos.push({ name: base(f.name), data, type: sniffType(data) }); } else photos.push({ name: `${p.md5 || p.identifier}.${p.type || 'jpeg'}`, missing: true }); }
    const loc = e.location || {};
    entries.push({ journal: jn.name, id: e.uuid, date: parseDate(e.creationDate), text: cleanText(e.text), title: titleOf(e.text), tags: e.tags || [], starred: !!e.starred,
      place: [loc.placeName, loc.localityName, loc.administrativeArea, loc.country].filter(Boolean).join(', '), lat: loc.latitude, lon: loc.longitude,
      weather: e.weather ? `${e.weather.conditionsDescription || ''}${e.weather.temperatureCelsius != null ? ` ${Math.round(e.weather.temperatureCelsius)}°C` : ''}`.trim() : '', photos, missing: photos.filter((p) => p.missing).length, words: cleanText(e.text).split(/\s+/).filter(Boolean).length });
  }
  entries.sort((a, b) => (b.date || 0) - (a.date || 0));
  return { entries, journals: journals.map((j) => [j.name, j.entries.length]), perYear: byKey(tally(entries.filter((e) => e.date), (e) => String(e.date.getFullYear()))), perMonth: byKey(tally(entries.filter((e) => e.date), (e) => e.date.toISOString().slice(0, 7))).slice(-24), tags: byCount(tally(entries.flatMap((e) => e.tags), (x) => x)).slice(0, 20), places: entries.filter((e) => e.lat != null), words: entries.reduce((a, e) => a + e.words, 0), photoCount: entries.reduce((a, e) => a + e.photos.length, 0), missing: entries.reduce((a, e) => a + e.missing, 0) };
}
