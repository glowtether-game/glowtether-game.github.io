// Letterboxd export (zip or its CSV files) and IMDb "Your ratings" / watchlist CSV -> films, diary, stats; Letterboxd-import CSV.
import { textOf, csvObjects, pick, parseDate, ymd, tally, byKey, byCount, toCsv, expand, base } from '../vendor/util.js';

export function readFiles(entries) {
  const films = new Map(); const diary = []; const reviews = []; let watchlist = 0;
  const key = (title, year) => `${String(title).toLowerCase()}|${year || ''}`;
  const get = (title, year) => { const k = key(title, year); if (!films.has(k)) films.set(k, { title, year: year || null, rating: null, watched: null, imdb: '', genres: [], directors: [], runtime: 0, src: new Set() }); return films.get(k); };
  for (const { name, text } of entries) {
    const n = base(name).toLowerCase(); const { head, rows } = csvObjects(text);
    if (head.includes('Const') && head.includes('Your Rating')) { // IMDb ratings
      for (const r of rows) { const type = pick(r, 'Title Type'); if (/episode/i.test(type)) continue; const f = get(pick(r, 'Title'), parseInt(pick(r, 'Year'), 10)); f.rating = (parseFloat(pick(r, 'Your Rating')) || 0) / 2; f.imdb = pick(r, 'Const'); f.watched ||= parseDate(pick(r, 'Date Rated')); f.genres = pick(r, 'Genres').split(/,\s*/).filter(Boolean); f.directors = pick(r, 'Directors').split(/,\s*/).filter(Boolean); f.runtime = parseInt(pick(r, 'Runtime (mins)'), 10) || 0; f.src.add('IMDb'); f.type = type; }
      continue;
    }
    if (head.includes('Const')) { watchlist += rows.length; continue; } // IMDb watchlist
    if (!head.includes('Name') || !head.includes('Year')) continue;
    if (n === 'watchlist.csv') { watchlist += rows.length; continue; }
    for (const r of rows) {
      const f = get(pick(r, 'Name'), parseInt(pick(r, 'Year'), 10)); f.src.add('Letterboxd'); f.uri = pick(r, 'Letterboxd URI') || f.uri;
      const rt = parseFloat(pick(r, 'Rating')); if (!isNaN(rt) && n !== 'watched.csv') f.rating = rt;
      const wd = parseDate(pick(r, 'Watched Date', 'Date')); if (wd && (!f.watched || wd > f.watched)) f.watched = wd;
      if (n === 'diary.csv') diary.push({ date: parseDate(pick(r, 'Watched Date', 'Date')), title: f.title, year: f.year, rating: isNaN(rt) ? null : rt, rewatch: /yes/i.test(pick(r, 'Rewatch')), tags: pick(r, 'Tags') });
      if (n === 'reviews.csv' && pick(r, 'Review')) reviews.push({ date: parseDate(pick(r, 'Watched Date', 'Date')), title: f.title, year: f.year, rating: isNaN(rt) ? null : rt, text: pick(r, 'Review') });
    }
  }
  const list = [...films.values()].map((f) => ({ ...f, src: [...f.src].join(' + ') }));
  return { films: list, diary, reviews, watchlist };
}
/** Letterboxd import CSV (Title, Year, Rating, WatchedDate, imdbID) */
export function letterboxdCsv(films) { return toCsv([['Title', 'Year', 'Rating', 'WatchedDate', 'imdbID'], ...films.map((f) => [f.title, f.year || '', f.rating != null ? Math.round(f.rating * 2) / 2 : '', f.watched ? ymd(f.watched) : '', f.imdb || ''])]); }
export async function parse(list) {
  const csvs = await expand(list, (p) => /\.csv$/i.test(p));
  const entries = []; for (const { path, file } of csvs) entries.push({ name: path, text: await textOf(file) });
  const d = readFiles(entries); if (!d.films.length) return null;
  const watched = d.diary.length ? d.diary : d.films.filter((f) => f.watched).map((f) => ({ date: f.watched }));
  return { ...d, perYear: byKey(tally(watched.filter((x) => x.date), (x) => String(x.date.getFullYear()))), decades: byKey(tally(d.films.filter((f) => f.year), (f) => Math.floor(f.year / 10) * 10 + 's')),
    ratings: [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5].map((r) => [String(r), d.films.filter((f) => f.rating === r).length]),
    genres: byCount(tally(d.films.flatMap((f) => f.genres), (g) => g)).slice(0, 12), directors: byCount(tally(d.films.flatMap((f) => f.directors), (g) => g)).slice(0, 12) };
}
