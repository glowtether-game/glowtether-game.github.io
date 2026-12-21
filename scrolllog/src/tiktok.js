// TikTok data download (JSON or TXT) -> watch history, likes, searches, comments, messages. No DOM: tested in Node.
// JSON (user_data.json / user_data_tiktok.json), older and newer key names:
//   Activity|Your Activity › "Video Browsing History"|"Watch History" › VideoList [{ Date, Link }]
//   … › "Like List" › ItemFavoriteList [{ Date, Link|link|VideoLink }]   … › "Search History"|"Searches" › SearchList [{ Date, SearchTerm }]
//   Comment › Comments › CommentsList [{ Date, Comment }]    "Direct Messages"|"Direct Message" › "Chat History"|"Direct Messages" › ChatHistory { "Chat History with x:": [{ Date, From, Content }] }
// TXT (zip of folders): "Browsing History.txt" / "Watch History.txt": "Date: 2024-03-01 12:00:00\nLink: https://…\n\n" …
// Dates are UTC ("YYYY-MM-DD HH:MM:SS").

export function tkTime(s) {
  const m = String(s || '').trim().match(/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]));
  const d = new Date(s); return isNaN(d) ? null : d;
}
const linkOf = (x) => x.Link || x.link || x.VideoLink || x.videoLink || x.url || '';
export const videoId = (link) => { const m = String(link).match(/\/(?:video|v)\/(\d{8,})/); return m ? m[1] : ''; };

function walk(o, fn, path = []) {
  if (!o || typeof o !== 'object') return;
  if (Array.isArray(o)) { fn(path, o); return; }
  for (const [k, v] of Object.entries(o)) {
    if (k.toLowerCase() === 'chathistory' && v && typeof v === 'object' && !Array.isArray(v)) { fn([...path, k], v); continue; }
    walk(v, fn, [...path, k]);
  }
}

const empty = () => ({ watched: [], likes: [], searches: [], comments: [], dms: [], user: '' });

/** One parsed user_data JSON -> data */
export function readJson(obj, into = empty()) {
  walk(obj, (path, v) => {
    const p = path.join(' › ').toLowerCase(); const last = (path[path.length - 1] || '').toLowerCase();
    if (last === 'chathistory' && !Array.isArray(v)) {
      for (const [name, list] of Object.entries(v)) if (Array.isArray(list)) into.dms.push({ name: name.replace(/^Chat History with\s*/i, '').replace(/:$/, '').trim(), messages: list.map((m) => ({ ts: tkTime(m.Date || m.date), from: m.From || m.from || '', text: m.Content || m.content || '' })).filter((m) => m.ts) });
      return;
    }
    if (!v.length || typeof v[0] !== 'object') return;
    if (last === 'videolist' && /(browsing|watch) history/.test(p)) for (const x of v) { const ts = tkTime(x.Date || x.date); if (ts) into.watched.push({ ts, link: linkOf(x) }); }
    else if (last === 'itemfavoritelist' || (/like list/.test(p) && last !== 'videolist')) for (const x of v) { const ts = tkTime(x.Date || x.date); if (ts) into.likes.push({ ts, link: linkOf(x) }); }
    else if (last === 'searchlist') for (const x of v) { const ts = tkTime(x.Date || x.date); if (ts) into.searches.push({ ts, term: x.SearchTerm || x.searchTerm || x['Search Term'] || '' }); }
    else if (last === 'commentslist') for (const x of v) { const ts = tkTime(x.Date || x.date); if (ts) into.comments.push({ ts, text: x.Comment || x.comment || '' }); }
  });
  const prof = obj?.Profile?.['Profile Information']?.ProfileMap || obj?.Profile?.['Profile Info']?.ProfileMap;
  if (prof && prof.userName) into.user = prof.userName;
  return into;
}

/** One TXT file of the TXT download -> data. name = the file name (decides the kind). */
export function readTxt(name, text, into = empty()) {
  const n = name.split('/').pop().toLowerCase();
  const blocks = String(text).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').split(/\n\s*\n/);
  const field = (b, k) => { const m = b.match(new RegExp(`^${k}\\s*:\\s*(.*)$`, 'im')); return m ? m[1].trim() : ''; };
  for (const b of blocks) {
    const ts = tkTime(field(b, 'Date')); if (!ts) continue;
    if (/^(video )?(browsing|watch) history/.test(n)) into.watched.push({ ts, link: field(b, '(?:Video )?Link') });
    else if (/^like list|^liked/.test(n)) into.likes.push({ ts, link: field(b, '(?:Video )?Link') });
    else if (/^search(es| history)/.test(n)) into.searches.push({ ts, term: field(b, 'Search ?Term') });
    else if (/^comment/.test(n)) into.comments.push({ ts, text: field(b, 'Comment') });
  }
  return into;
}

/** Join parts, drop duplicates, sort by time (oldest first). */
export function finish(d) {
  const uniq = (a, key) => { const s = new Set(); return a.filter((x) => { const k = key(x); if (s.has(k)) return false; s.add(k); return true; }).sort((x, y) => x.ts - y.ts); };
  d.watched = uniq(d.watched, (x) => x.ts.getTime() + x.link); d.likes = uniq(d.likes, (x) => x.ts.getTime() + x.link);
  d.searches = uniq(d.searches, (x) => x.ts.getTime() + x.term); d.comments = uniq(d.comments, (x) => x.ts.getTime() + x.text);
  for (const c of d.dms) c.messages.sort((a, b) => a.ts - b.ts);
  return d;
}

/** Estimated watch time: the time until the next video, at most CAP (3 minutes). The last video of a session counts AVG. */
export const CAP = 180000, AVG = 30000;
export function watchMs(watched) {
  const out = new Array(watched.length);
  for (let i = 0; i < watched.length; i++) { const gap = i + 1 < watched.length ? watched[i + 1].ts - watched[i].ts : Infinity; out[i] = gap >= 0 && gap <= CAP ? gap : AVG; }
  return out;
}

const pad = (n) => String(n).padStart(2, '0');
export const monthOf = (t) => `${t.getFullYear()}-${pad(t.getMonth() + 1)}`;
export const dayOf = (t) => `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}`;

/** Totals for a time window [from, to) (Dates or null). */
export function summary(d, from = null, to = null) {
  const inW = (x) => (!from || x.ts >= from) && (!to || x.ts < to);
  const ms = watchMs(d.watched);
  const byDay = new Map(), byMonth = new Map(), byHour = new Array(24).fill(0), byWeekday = new Array(7).fill(0); let total = 0, n = 0;
  const vids = new Map();
  d.watched.forEach((x, i) => {
    if (!inW(x)) return; n++; total += ms[i];
    const dk = dayOf(x.ts), mk = monthOf(x.ts);
    byDay.set(dk, (byDay.get(dk) || 0) + ms[i]); byMonth.set(mk, (byMonth.get(mk) || 0) + ms[i]); byHour[x.ts.getHours()] += ms[i]; byWeekday[x.ts.getDay()] += ms[i];
    const id = videoId(x.link) || x.link; if (id) vids.set(id, { link: x.link, n: (vids.get(id)?.n || 0) + 1 });
  });
  const terms = new Map(); for (const s of d.searches) if (inW(s) && s.term) { const k = s.term.trim().toLowerCase(); terms.set(k, (terms.get(k) || 0) + 1); }
  return {
    videos: n, hours: total / 3600000, days: byDay.size, likes: d.likes.filter(inW).length, searches: d.searches.filter(inW).length, comments: d.comments.filter(inW).length,
    byDay: [...byDay].sort(), byMonth: [...byMonth].sort(), byHour, byWeekday,
    rewatched: [...vids.values()].filter((v) => v.n > 1).sort((a, b) => b.n - a.n).slice(0, 50), topSearches: [...terms].sort((a, b) => b[1] - a[1]).slice(0, 50),
    first: d.watched.find(inW)?.ts || null, last: [...d.watched].reverse().find(inW)?.ts || null,
  };
}

/** The last N days before the newest watched video (or the newest entry when there is no watch history): [from, null] */
export function lastDays(d, days = 30) {
  let newest = -Infinity;
  for (const a of d.watched.length ? [d.watched] : [d.likes, d.searches, d.comments]) for (const x of a) if (x.ts.getTime() > newest) newest = x.ts.getTime();
  if (newest === -Infinity) return [null, null];
  return [new Date(newest - days * 86400000), null];
}
