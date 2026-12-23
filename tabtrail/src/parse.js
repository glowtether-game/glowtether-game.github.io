// Browser history: the Chrome / Edge / Brave / Vivaldi / Opera "History" file (SQLite) and Google Takeout "Chrome/History.json"
// (or BrowserHistory.json). Times in the History file are microseconds since 1601-01-01 (UTC).
import { bytesOf, textOf, expand, base, tally, byCount, byKey } from '../vendor/util.js';

export const webkit = (us) => (us ? new Date(Number(us) / 1000 - 11644473600000) : null);
export const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const TRANS = ['link', 'typed', 'bookmark', 'subframe', 'subframe', 'generated', 'start page', 'form', 'reload', 'keyword', 'keyword'];
export function readDb(SQL, bytes) {
  const db = new SQL.Database(bytes);
  try {
    const q = (s) => { const r = db.exec(s); return r[0] ? r[0].values.map((v) => Object.fromEntries(r[0].columns.map((c, i) => [c, v[i]]))) : []; };
    const tables = q("select name from sqlite_master where type='table'").map((r) => r.name);
    const has = (t, c) => q(`pragma table_info('${t}')`).some((r) => r.name === c); const col = (t, c, alias, dflt = 'NULL') => (has(t, c) ? `${c} ${alias}` : `${dflt} ${alias}`);
    if (!tables.includes('urls')) return null;
    const visits = tables.includes('visits') ? q(`select v.visit_time t, u.url, u.title, v.transition tr, ${has('visits', 'visit_duration') ? 'v.visit_duration' : '0'} d from visits v join urls u on u.id = v.url order by v.visit_time desc`) : [];
    const urls = q('select url, title, visit_count n, typed_count typed, last_visit_time t from urls order by visit_count desc');
    const dls = tables.includes('downloads') ? q(`select ${has('downloads', 'target_path') ? 'target_path' : has('downloads', 'full_path') ? 'full_path' : "''"} p, ${has('downloads', 'total_bytes') ? 'total_bytes' : '0'} b, start_time t, ${col('downloads', 'tab_url', '', has('downloads', 'url') ? 'url' : "''").trim()} u, ${col('downloads', 'mime_type', '', "''").trim()} m from downloads order by start_time desc`) : [];
    const terms = tables.includes('keyword_search_terms') ? q('select k.term, u.last_visit_time t from keyword_search_terms k join urls u on u.id = k.url_id order by u.last_visit_time desc') : [];
    return {
      visits: visits.map((v) => ({ time: webkit(v.t), url: v.url, title: v.title || '', how: TRANS[Number(v.tr) & 0xff] || '', secs: Math.round(Number(v.d || 0) / 1e6) })),
      urls: urls.map((u) => ({ url: u.url, title: u.title || '', n: Number(u.n), typed: Number(u.typed), last: webkit(u.t) })),
      downloads: dls.map((x) => ({ time: webkit(x.t), file: String(x.p || '').split(/[\\/]/).pop(), path: x.p, size: Number(x.b || 0), from: x.u || '', type: x.m || '' })),
      searches: terms.map((x) => ({ time: webkit(x.t), term: x.term })),
    };
  } finally { db.close(); }
}
export function readTakeout(j) {
  const arr = j['Browser History'] || j.BrowserHistory || (Array.isArray(j) ? j : null); if (!arr) return null;
  return { visits: arr.map((x) => ({ time: x.time_usec ? new Date(Number(x.time_usec) / 1000) : null, url: x.url, title: x.title || '', how: String(x.page_transition || '').toLowerCase(), secs: 0 })).sort((a, b) => (b.time || 0) - (a.time || 0)), urls: [], downloads: [], searches: [] };
}
export async function parse(list, { sql } = {}) {
  const files = await expand(list, (p) => /(^|\/)History$|history\.(json|sqlite|db)$|browserhistory\.json$/i.test(p) || /(^|\/)History( \(\d+\))?$/i.test(p));
  const parts = [];
  for (const { path, file } of files) {
    const b = await bytesOf(file);
    if (String.fromCharCode(...b.subarray(0, 15)) === 'SQLite format 3') { const SQL = await sql(); const r = readDb(SQL, b); if (r) parts.push(r); }
    else if (/\.json$/i.test(path)) { try { const r = readTakeout(JSON.parse(await textOf(file))); if (r) parts.push(r); } catch (e) {} }
  }
  if (!parts.length) return null;
  const d = { visits: parts.flatMap((p) => p.visits), urls: parts.flatMap((p) => p.urls), downloads: parts.flatMap((p) => p.downloads), searches: parts.flatMap((p) => p.searches) };
  d.visits.sort((a, b) => (b.time || 0) - (a.time || 0));
  if (!d.urls.length) d.urls = byCount([...tally(d.visits, (v) => v.url)]).map(([url, n]) => ({ url, n, title: d.visits.find((v) => v.url === url).title, last: d.visits.find((v) => v.url === url).time, typed: 0 }));
  const vt = d.visits.filter((v) => v.time && !isNaN(v.time));
  d.sites = byCount(tally(d.visits, (v) => host(v.url))).slice(0, 20);
  d.perDay = byKey(tally(vt, (v) => v.time.toISOString().slice(0, 10))).slice(-60);
  d.hours = Array.from({ length: 24 }, (_, h) => [String(h), vt.filter((v) => v.time.getHours() === h).length]);
  d.first = vt.at(-1)?.time; d.last = vt[0]?.time;
  return d;
}
