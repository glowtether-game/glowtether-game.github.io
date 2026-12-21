// Google Takeout "YouTube and YouTube Music" › history › watch-history.json|.html and search-history.json|.html
// -> watches and searches, then totals. No DOM: tested in Node (the HTML is read with regular expressions).
// JSON entry: { header: "YouTube", title: "Watched How to …", titleUrl, subtitles: [{ name: channel, url }], time: ISO, details?: [{ name: "From Google Ads" }] }

const WATCH = [/^Watched\s+/, /^Has visto\s+/, /^Vous avez regardé\s+/, /^Visto\s+/, /^Assistiu a\s+/, /\s+を視聴しました$/, /\s+angesehen$/, /^Hai guardato\s+/, /\s+시청함$/];
const SEARCH = [/^Searched for\s+/, /^Has buscado\s+/, /^Vous avez recherché\s+/, /^Pesquisou\s+/, /\s+を検索しました$/, /\s+gesucht$/, /^Hai cercato\s+/, /\s+검색함$/];
const strip = (s, list) => { for (const r of list) if (r.test(s)) return s.replace(r, '').trim(); return null; };
const vid = (u) => { const m = String(u || '').match(/[?&]v=([\w-]{6,})/) || String(u || '').match(/youtu\.be\/([\w-]{6,})/); return m ? m[1] : ''; };

/** JSON array -> { watches: [{ ts, title, id, channel, music }], searches: [{ ts, q }] } */
export function readJson(arr, into = { watches: [], searches: [] }) {
  if (!Array.isArray(arr)) return into;
  for (const x of arr) {
    if (!x || !x.time || (x.details || []).some((d) => /ads/i.test(d.name || ''))) continue;
    const ts = new Date(x.time); if (isNaN(ts)) continue;
    const title = String(x.title || '');
    const w = strip(title, WATCH);
    if (w !== null || x.titleUrl && /watch\?v=/.test(x.titleUrl)) {
      const t = w !== null ? w : title; const id = vid(x.titleUrl);
      into.watches.push({ ts, title: /^https?:\/\//.test(t) ? '' : t, id, channel: (x.subtitles && x.subtitles[0] && x.subtitles[0].name) || '', music: /music/i.test(x.header || '') });
      continue;
    }
    const q = strip(title, SEARCH);
    if (q !== null) into.searches.push({ ts, q });
  }
  return into;
}

const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11 };
const ent = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n));
/** The date line of the HTML (local time as shown, zone name ignored): "Mar 1, 2024, 9:34:56 PM JST", "2024/03/01 21:34:56 JST", "1 Mar 2024, 21:34:56 GMT" */
export function htmlTime(s) {
  s = ent(s).replace(/[\u202f\u00a0]/g, ' ').trim();
  let m = s.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2}) (\d{1,2}):(\d\d):(\d\d)/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  m = s.match(/^([A-Za-z]{3,4})\.? (\d{1,2}), (\d{4}),? (\d{1,2}):(\d\d):(\d\d)\s*([AP]M)?/i);
  if (m && MONTHS[m[1].toLowerCase()] !== undefined) { let h = +m[4]; if (m[7]) { const pm = /p/i.test(m[7]); if (pm && h < 12) h += 12; if (!pm && h === 12) h = 0; } return new Date(+m[3], MONTHS[m[1].toLowerCase()], +m[2], h, +m[5], +m[6]); }
  m = s.match(/^(\d{1,2}) ([A-Za-z]{3,4})\.? (\d{4}),? (\d{1,2}):(\d\d):(\d\d)/);
  if (m && MONTHS[m[2].toLowerCase()] !== undefined) return new Date(+m[3], MONTHS[m[2].toLowerCase()], +m[1], +m[4], +m[5], +m[6]);
  return null;
}

/** The Takeout HTML (My Activity style) -> same as readJson */
export function readHtml(html, into = { watches: [], searches: [] }) {
  const cells = String(html).split(/<div class="outer-cell/).slice(1);
  for (const c of cells) {
    const header = (c.match(/<p class="mdl-typography--title">([^<]*)/) || [, ''])[1];
    const bodyM = c.match(/<div class="content-cell[^"]*mdl-typography--body-1">([\s\S]*?)<\/div>/);
    if (!bodyM) continue;
    if (/From Google Ads|Google 広告/.test(c)) continue;
    const body = bodyM[1];
    const parts = body.split(/<br\s*\/?>/).map((x) => x.trim()).filter(Boolean);
    const ts = htmlTime(parts[parts.length - 1].replace(/<[^>]+>/g, '')); if (!ts) continue;
    const links = [...body.matchAll(/<a href="([^"]*)">([\s\S]*?)<\/a>/g)].map((m) => ({ href: ent(m[1]), text: ent(m[2].replace(/<[^>]+>/g, '')) }));
    const first = ent(parts[0].replace(/<[^>]+>/g, '')).trim();
    if (links[0] && /watch\?v=|youtu\.be/.test(links[0].href)) {
      const title = /^https?:\/\//.test(links[0].text) ? '' : links[0].text;
      into.watches.push({ ts, title, id: vid(links[0].href), channel: links[1] && /channel|@|\/user\//.test(links[1].href) ? links[1].text : '', music: /music/i.test(header) });
    } else if (strip(first, SEARCH) !== null) into.searches.push({ ts, q: strip(first, SEARCH) });
  }
  return into;
}

export function finish(d) {
  const s1 = new Set(), s2 = new Set();
  d.watches = d.watches.filter((w) => { const k = w.ts.getTime() + '|' + w.id; if (s1.has(k)) return false; s1.add(k); return true; }).sort((a, b) => a.ts - b.ts);
  d.searches = d.searches.filter((w) => { const k = w.ts.getTime() + '|' + w.q; if (s2.has(k)) return false; s2.add(k); return true; }).sort((a, b) => a.ts - b.ts);
  return d;
}

/** Estimated minutes per watch: the time until the next watch, at most 15 minutes; if the next is further away, 5 minutes. */
export const CAP_MIN = 15, LONE_MIN = 5;
export function estMinutes(ws) {
  const out = new Array(ws.length);
  for (let i = 0; i < ws.length; i++) { const g = i + 1 < ws.length ? (ws[i + 1].ts - ws[i].ts) / 60000 : Infinity; out[i] = g >= 0 && g <= CAP_MIN ? g : LONE_MIN; }
  return out;
}

const pad = (n) => String(n).padStart(2, '0');
export const periodOf = (t) => `${t.getFullYear()}-${pad(t.getMonth() + 1)}`;

/** Totals for 'all', '2024' or '2024-03'. */
export function stats(d, period = 'all', topN = 10, music = 'both') {
  const est = estMinutes(d.watches);
  const ok = (w) => (period === 'all' || periodOf(w.ts).startsWith(period)) && (music === 'both' || (music === 'music') === w.music);
  const ch = new Map(), vids = new Map(), byYear = new Map(), byMonth = new Map(), byHour = new Array(24).fill(0), byWeekday = new Array(7).fill(0), days = new Set();
  let n = 0, min = 0, removed = 0;
  d.watches.forEach((w, i) => {
    if (!ok(w)) return; n++; min += est[i]; days.add(w.ts.toDateString());
    if (!w.title && !w.channel) removed++;
    if (w.channel) { const r = ch.get(w.channel) || { name: w.channel, n: 0, min: 0 }; r.n++; r.min += est[i]; ch.set(w.channel, r); }
    if (w.id) { const r = vids.get(w.id) || { name: w.title || w.id, channel: w.channel, id: w.id, n: 0 }; r.n++; if (w.title) r.name = w.title; vids.set(w.id, r); }
    const y = w.ts.getFullYear(); byYear.set(y, (byYear.get(y) || 0) + 1); const m = periodOf(w.ts); byMonth.set(m, (byMonth.get(m) || 0) + 1);
    byHour[w.ts.getHours()]++; byWeekday[w.ts.getDay()]++;
  });
  const q = new Map(); for (const s of d.searches) if (period === 'all' || periodOf(s.ts).startsWith(period)) { const k = s.q.toLowerCase(); q.set(k, (q.get(k) || 0) + 1); }
  return {
    count: n, hours: min / 60, days: days.size, channelsN: ch.size, videosN: vids.size, removed,
    channels: [...ch.values()].sort((a, b) => b.n - a.n || b.min - a.min).slice(0, topN),
    videos: [...vids.values()].sort((a, b) => b.n - a.n).slice(0, topN),
    searches: [...q].sort((a, b) => b[1] - a[1]).slice(0, topN).map(([k, v]) => ({ name: k, n: v })), searchesN: [...q.values()].reduce((a, b) => a + b, 0),
    byYear: [...byYear].sort((a, b) => a[0] - b[0]), byMonth: [...byMonth].sort(), byHour, byWeekday,
  };
}
