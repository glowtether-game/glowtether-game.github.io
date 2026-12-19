// Spotify "Extended streaming history" and "Account data" files -> plays and totals. No DOM: tested in Node.

/** One parsed file (an array) -> normalized plays [{ t, ms, track, artist, album, kind, skipped, uri }] */
export function readPlays(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (const x of arr) {
    if (!x || typeof x !== 'object') continue;
    if ('ts' in x && 'ms_played' in x) {
      const t = new Date(x.ts); if (isNaN(t)) continue;
      if (x.master_metadata_track_name) out.push({ t, ms: +x.ms_played || 0, track: x.master_metadata_track_name, artist: x.master_metadata_album_artist_name || '', album: x.master_metadata_album_album_name || '', kind: 'music', skipped: !!x.skipped, uri: x.spotify_track_uri || '' });
      else if (x.episode_name) out.push({ t, ms: +x.ms_played || 0, track: x.episode_name, artist: x.episode_show_name || '', album: '', kind: 'podcast', skipped: !!x.skipped, uri: x.spotify_episode_uri || '' });
      else if (x.audiobook_title) out.push({ t, ms: +x.ms_played || 0, track: x.audiobook_chapter_title || x.audiobook_title, artist: x.audiobook_title, album: '', kind: 'audiobook', skipped: false, uri: '' });
    } else if ('endTime' in x && 'msPlayed' in x) {
      const m = String(x.endTime).match(/(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d)/); if (!m) continue;
      const t = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
      if (x.trackName) out.push({ t, ms: +x.msPlayed || 0, track: x.trackName, artist: x.artistName || '', album: '', kind: 'music', skipped: false, uri: '' });
      else if (x.episodeName) out.push({ t, ms: +x.msPlayed || 0, track: x.episodeName, artist: x.podcastName || '', album: '', kind: 'podcast', skipped: false, uri: '' });
    }
  }
  return out;
}

/** Joins files, drops exact duplicates (the same play in two files), sorts by time. */
export function mergePlays(lists) {
  const seen = new Set(), out = [];
  for (const l of lists) for (const p of l) { const k = p.t.getTime() + '|' + p.track + '|' + p.ms; if (seen.has(k)) continue; seen.add(k); out.push(p); }
  return out.sort((a, b) => a.t - b.t);
}

const COUNTED = 30000; // a play counts as "played" from 30 seconds, like Spotify
const pad = (n) => String(n).padStart(2, '0');
export const periodOf = (t) => `${t.getFullYear()}-${pad(t.getMonth() + 1)}`;

/** Totals for the plays in a period ('all', '2023' or '2023-05'), kind 'music' by default. */
export function stats(plays, period = 'all', kind = 'music', topN = 10) {
  const ps = plays.filter((p) => p.kind === kind && (period === 'all' || periodOf(p.t).startsWith(period)));
  const tally = (keyOf, nameOf, byPlays = false) => { const m = new Map(); for (const p of ps) { const k = keyOf(p); if (!k) continue; const r = m.get(k) || { name: nameOf(p), ms: 0, plays: 0 }; r.ms += p.ms; if (p.ms >= COUNTED) r.plays++; m.set(k, r); } return [...m.values()].sort((a, b) => (byPlays ? b.plays - a.plays || b.ms - a.ms : b.ms - a.ms || b.plays - a.plays)); };
  const artists = tally((p) => p.artist, (p) => p.artist);
  const tracks = tally((p) => p.track + '\u0000' + p.artist, (p) => `${p.track} — ${p.artist}`, true);
  const albums = tally((p) => (p.album ? p.album + '\u0000' + p.artist : ''), (p) => `${p.album} — ${p.artist}`);
  const byYear = new Map(), byHour = new Array(24).fill(0), byWeekday = new Array(7).fill(0), days = new Set();
  let ms = 0, played = 0, skipped = 0;
  for (const p of ps) { ms += p.ms; if (p.ms >= COUNTED) played++; if (p.skipped) skipped++; const y = p.t.getFullYear(); byYear.set(y, (byYear.get(y) || 0) + p.ms); byHour[p.t.getHours()] += p.ms; byWeekday[p.t.getDay()] += p.ms; days.add(p.t.toDateString()); }
  return { count: ps.length, played, skipped, hours: ms / 3600000, days: days.size, artistsN: artists.length, tracksN: tracks.length, artists: artists.slice(0, topN), tracks: tracks.slice(0, topN), albums: albums.slice(0, topN), byYear: [...byYear].sort((a, b) => a[0] - b[0]), byHour, byWeekday, first: ps[0]?.t || null, last: ps[ps.length - 1]?.t || null };
}
