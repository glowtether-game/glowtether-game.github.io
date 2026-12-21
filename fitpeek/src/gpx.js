// GPX and TCX tracks (Strava bulk export, Garmin Connect, other apps) -> the same activity shape as fit.js,
// and the activities.csv of the Strava bulk export (names and types of the activities).
import { totalsOf } from './fit.js';
import { csvObjects } from './csv.js';

const unx = (s) => String(s ?? '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
const tag = (s, name) => { const m = s.match(new RegExp(`<(?:\\w+:)?${name}\\b[^>]*>([\\s\\S]*?)</(?:\\w+:)?${name}>`)); return m ? unx(m[1].trim()) : null; };
const num = (v) => (v === null || v === '' || isNaN(+v) ? null : +v);

export function gpxActivity(text) {
  const points = [];
  const re = /<(?:\w+:)?trkpt\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?trkpt>|<(?:\w+:)?trkpt\b([^>]*)\/>/g; let m;
  while ((m = re.exec(text))) {
    const at = m[1] || m[3] || '', body = m[2] || '';
    const lat = num((at.match(/lat\s*=\s*"([^"]+)"/) || [])[1]), lon = num((at.match(/lon\s*=\s*"([^"]+)"/) || [])[1]);
    const t = tag(body, 'time');
    points.push({ t: t ? new Date(t) : null, lat, lon, ele: num(tag(body, 'ele')), hr: num(tag(body, 'hr')), cad: num(tag(body, 'cad')), dist: null, speed: null, power: num(tag(body, 'power')) });
  }
  const pts = points.filter((p) => p.t && !isNaN(p.t));
  const head = text.slice(0, text.search(/<(?:\w+:)?trkseg/) >>> 0);
  const name = tag(head.replace(/<metadata>[\s\S]*?<\/metadata>/, ''), 'name') || '';
  const type = tag(head.replace(/<metadata>[\s\S]*?<\/metadata>/, ''), 'type') || '';
  return { start: pts[0]?.t || null, sport: normSport(type) || 'Workout', name, points: pts, laps: [], totals: totalsOf(pts) };
}

export function tcxActivity(text) {
  const points = [];
  const re = /<(?:\w+:)?Trackpoint\b[^>]*>([\s\S]*?)<\/(?:\w+:)?Trackpoint>/g; let m;
  while ((m = re.exec(text))) {
    const b = m[1]; const t = tag(b, 'Time');
    points.push({ t: t ? new Date(t) : null, lat: num(tag(b, 'LatitudeDegrees')), lon: num(tag(b, 'LongitudeDegrees')), ele: num(tag(b, 'AltitudeMeters')), dist: num(tag(b, 'DistanceMeters')),
      hr: num(tag(tag(b, 'HeartRateBpm') || '', 'Value')), cad: num(tag(b, 'Cadence')), speed: num(tag(b, 'Speed')), power: num(tag(b, 'Watts')) });
  }
  const pts = points.filter((p) => p.t && !isNaN(p.t));
  if (pts.some((p) => p.dist != null)) { let last = 0; for (const p of pts) { if (p.dist == null) p.dist = last; last = p.dist; } }
  const sport = (text.match(/<Activity\s+Sport="([^"]+)"/) || [])[1] || '';
  const totals = totalsOf(pts);
  const cal = [...text.matchAll(/<Calories>(\d+)<\/Calories>/g)].reduce((a, x) => a + +x[1], 0); if (cal) totals.calories = cal;
  return { start: pts[0]?.t || null, sport: normSport(sport) || 'Workout', name: '', points: pts, laps: [], totals };
}

const SP = { running: 'Run', run: 'Run', '9': 'Run', biking: 'Ride', cycling: 'Ride', ride: 'Ride', '1': 'Ride', walking: 'Walk', walk: 'Walk', hiking: 'Hike', hike: 'Hike', swimming: 'Swim', swim: 'Swim' };
export function normSport(s) { const k = String(s || '').trim().toLowerCase(); return SP[k] || (k ? k.replace(/^\w/, (c) => c.toUpperCase()) : ''); }

/** Strava bulk export activities.csv -> Map(file path in export, lowercase, without .gz -> { id, name, type, date }) */
export function stravaIndex(text) {
  const out = new Map();
  for (const r of csvObjects(text)) {
    const file = (r.Filename || r['File Name'] || '').trim(); if (!file) continue;
    out.set(file.toLowerCase().replace(/\.gz$/, ''), { id: r['Activity ID'] || '', name: r['Activity Name'] || '', type: r['Activity Type'] || '', date: r['Activity Date'] || '' });
  }
  return out;
}
