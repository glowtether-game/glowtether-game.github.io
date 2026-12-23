// Netflix "Download your personal information" ViewingActivity.csv (and the simple NetflixViewingHistory.csv) -> hours, shows, profiles.
import { textOf, csvObjects, pick, parseDate, hms, tally, byKey, byCount, ymd, expand } from '../vendor/util.js';

/** "Show: Season 2: Episode" -> "Show" (also Limited Series, Part, Chapter, Temporada, Staffel, シーズン …) */
export function showOf(title) {
  const m = String(title).match(/^(.*?):\s*(?:Season|Series|Limited Series|Part|Chapter|Volume|Book|Collection|Temporada|Staffel|Saison|Stagione|Parte|Teil|Partie|시즌|シーズン|第)[^:]*:/i);
  if (m) return m[1].trim();
  const p = String(title).split(': '); return p.length >= 3 ? p[0].trim() : null;
}
export function readActivity(text) {
  const { head, rows } = csvObjects(text, ['Title']);
  const full = head.some((h) => /start time/i.test(h));
  const out = [];
  if (full) {
    for (const r of rows) {
      if (pick(r, 'Supplemental Video Type')) continue; // trailers, hooks, teasers
      const sec = hms(pick(r, 'Duration')); const title = pick(r, 'Title');
      out.push({ profile: pick(r, 'Profile Name'), start: parseDate(pick(r, 'Start Time') + ' UTC'), sec, title, show: showOf(title), device: pick(r, 'Device Type'), country: pick(r, 'Country').replace(/\s*\(.*\)/, '') });
    }
  } else {
    const dates = rows.map((r) => pick(r, 'Date'));
    const dayFirst = dates.some((d) => +String(d).split(/[/.]/)[0] > 12);
    for (const r of rows) {
      let s = pick(r, 'Date'); if (dayFirst && /^\d+\/\d+\//.test(s)) { const [a, b, c] = s.split('/'); s = `${b}/${a}/${c}`; }
      const title = pick(r, 'Title'); out.push({ profile: '', start: parseDate(s), sec: 0, title, show: showOf(title), device: '', country: '' });
    }
  }
  return { full, views: out };
}
export async function parse(list) {
  const csvs = await expand(list, (p) => /viewingactivity|viewinghistory/i.test(p) && /\.csv$/i.test(p));
  let views = [], full = false;
  for (const { file } of csvs) { const r = readActivity(await textOf(file)); views.push(...r.views); full ||= r.full; }
  views = views.filter((v) => v.start && !isNaN(v.start)); if (!views.length) return null;
  const hrs = (v) => v.sec / 3600;
  return { full, views,
    perYear: byKey(tally(views, (v) => String(v.start.getFullYear()), full ? hrs : undefined)),
    perMonth: byKey(tally(views, (v) => v.start.toISOString().slice(0, 7), full ? hrs : undefined)).slice(-24),
    perHour: [...Array(24)].map((_, h) => [String(h), views.filter((v) => v.start.getHours() === h).reduce((a, v) => a + (full ? hrs(v) : 1), 0)]),
    shows: byCount(tally(views, (v) => v.show || v.title, full ? hrs : undefined)).slice(0, 25),
    profiles: byCount(tally(views, (v) => v.profile, full ? hrs : undefined)), devices: byCount(tally(views, (v) => v.device, full ? hrs : undefined)).slice(0, 10),
    totalHours: views.reduce((a, v) => a + hrs(v), 0) };
}
