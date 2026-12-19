// Google Maps Timeline / Location History in all its export formats -> visits, moves and points. No DOM: tested in Node.

const E7 = (v) => (v == null ? null : +v / 1e7);
const fixE7 = (v) => { if (v == null) return null; let x = +v; if (x > 1800000000) x -= 4294967296; return x / 1e7; }; // old exports wrap negatives
/** "35.6812°, 139.7671°" or "geo:35.68,139.76" -> [lat, lon] */
export function latLng(s) {
  if (!s) return null;
  if (typeof s === 'object') { if (s.latLng) return latLng(s.latLng); if (s.latitudeE7 != null) return [fixE7(s.latitudeE7), fixE7(s.longitudeE7)]; if (s.latE7 != null) return [fixE7(s.latE7), fixE7(s.lngE7)]; return null; }
  const m = String(s).match(/(-?\d+(?:\.\d+)?)°?\s*,\s*(-?\d+(?:\.\d+)?)/);
  return m ? [+m[1], +m[2]] : null;
}
const time = (v) => { if (v == null) return null; if (typeof v === 'number' || /^\d+$/.test(v)) return new Date(+v); const d = new Date(v); return isNaN(d) ? null : d; };

export function km([a, b], [c, d]) {
  const R = 6371, r = Math.PI / 180, x = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
}
const pathKm = (p) => { let s = 0; for (let i = 1; i < p.length; i++) s += km(p[i - 1], p[i]); return s; };

export const MODE = (t) => {
  const s = String(t || '').toUpperCase();
  if (/WALK|ON_FOOT|RUN|HIK/.test(s)) return 'walk';
  if (/CYCL|BIK/.test(s)) return 'bike';
  if (/FLY|AIR/.test(s)) return 'fly';
  if (/TRAIN|SUBWAY|TRAM|RAIL|BUS|FERRY|BOAT|TRANSIT/.test(s)) return 'transit';
  if (/VEHICLE|CAR|DRIV|TAXI|MOTOR/.test(s)) return 'car';
  return 'other';
};

/** Reads any one parsed file. Returns { visits, moves, points } (may be empty). */
export function readTimeline(obj) {
  const visits = [], moves = [], points = [];
  const segs = Array.isArray(obj) ? obj : obj?.semanticSegments;
  if (Array.isArray(obj?.timelineObjects)) {
    for (const o of obj.timelineObjects) {
      if (o.placeVisit) {
        const v = o.placeVisit, loc = v.location || {}, d = v.duration || {};
        const ll = latLng(loc) || latLng(v.centerLatE7 != null ? { latE7: v.centerLatE7, lngE7: v.centerLngE7 } : null);
        if (ll) visits.push({ start: time(d.startTimestamp || d.startTimestampMs), end: time(d.endTimestamp || d.endTimestampMs), ll, name: loc.name || '', address: loc.address || '', type: loc.semanticType || '' });
      } else if (o.activitySegment) {
        const a = o.activitySegment, d = a.duration || {};
        const s = latLng(a.startLocation), e = latLng(a.endLocation);
        let path = (a.simplifiedRawPath?.points || a.waypointPath?.waypoints || []).map(latLng).filter(Boolean);
        if (s) path = [s, ...path]; if (e) path = [...path, e];
        if (path.length >= 2) moves.push({ start: time(d.startTimestamp || d.startTimestampMs), end: time(d.endTimestamp || d.endTimestampMs), mode: MODE(a.activityType), km: a.distance ? a.distance / 1000 : a.waypointPath?.distanceMeters ? a.waypointPath.distanceMeters / 1000 : pathKm(path), path });
      }
    }
  } else if (Array.isArray(segs)) {
    for (const g of segs) {
      const start = time(g.startTime), end = time(g.endTime);
      if (g.visit) {
        const c = g.visit.topCandidate || {};
        const ll = latLng(c.placeLocation);
        if (ll) visits.push({ start, end, ll, name: '', address: '', type: c.semanticType || '', placeId: c.placeId || '' });
      } else if (g.activity) {
        const a = g.activity, s = latLng(a.start), e = latLng(a.end);
        if (s && e) moves.push({ start, end, mode: MODE(a.topCandidate?.type), km: a.distanceMeters ? +a.distanceMeters / 1000 : km(s, e), path: [s, e] });
      } else if (Array.isArray(g.timelinePath)) {
        for (const p of g.timelinePath) {
          const ll = latLng(p.point); if (!ll) continue;
          const t = p.time ? time(p.time) : start && p.durationMinutesOffsetFromStartTime != null ? new Date(start.getTime() + +p.durationMinutesOffsetFromStartTime * 60000) : start;
          points.push({ t, ll });
        }
      }
    }
  } else if (Array.isArray(obj?.locations)) {
    for (const l of obj.locations) { const ll = latLng(l); const t = time(l.timestamp || l.timestampMs); if (ll && t) points.push({ t, ll }); }
  }
  return { visits, moves, points };
}

const pad = (n) => String(n).padStart(2, '0');
export const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** Merges files, removes duplicates and groups by local day. */
export function buildDays(parts) {
  const days = new Map();
  const get = (d) => { const k = dayKey(d); if (!days.has(k)) days.set(k, { key: k, visits: [], moves: [], points: [] }); return days.get(k); };
  const seenV = new Set(), seenM = new Set();
  for (const p of parts) {
    for (const v of p.visits) { if (!v.start) continue; const k = v.start.getTime() + '|' + v.ll[0].toFixed(4); if (seenV.has(k)) continue; seenV.add(k); get(v.start).visits.push(v); }
    for (const m of p.moves) { if (!m.start) continue; const k = m.start.getTime() + '|' + m.mode; if (seenM.has(k)) continue; seenM.add(k); get(m.start).moves.push(m); }
    for (const pt of p.points) if (pt.t) get(pt.t).points.push(pt);
  }
  for (const d of days.values()) { d.visits.sort((a, b) => a.start - b.start); d.moves.sort((a, b) => a.start - b.start); d.points.sort((a, b) => a.t - b.t); d.km = d.moves.reduce((s, m) => s + m.km, 0) || pathKm(d.points.map((p) => p.ll)); }
  return [...days.values()].sort((a, b) => (a.key < b.key ? -1 : 1));
}

/** Point in country (GeoJSON-like {n, g:{t, c}}), ray casting. */
export function countryOf(ll, countries) {
  const [lat, lon] = ll;
  const inRing = (ring) => { let ins = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [xi, yi] = ring[i], [xj, yj] = ring[j]; if ((yi > lat) !== (yj > lat) && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) ins = !ins; } return ins; };
  const inPoly = (poly) => inRing(poly[0]) && !poly.slice(1).some(inRing);
  for (const c of countries) { const polys = c.g.t === 'Polygon' ? [c.g.c] : c.g.c; if (polys.some(inPoly)) return c.n; }
  return '';
}

/** Totals for a list of days (the Pro summary). */
export function summary(days, countries) {
  const byMode = {}; let total = 0; const places = new Map(), cs = new Set();
  for (const d of days) {
    for (const m of d.moves) { byMode[m.mode] = (byMode[m.mode] || 0) + m.km; total += m.km; }
    if (!d.moves.length) total += d.km || 0;
    for (const v of d.visits) {
      const k = v.name || v.placeId || v.ll.map((x) => x.toFixed(3)).join(',');
      const p = places.get(k) || { name: v.name, type: v.type, ll: v.ll, n: 0, hours: 0 }; p.n++; if (v.end && v.start) p.hours += (v.end - v.start) / 3600000; places.set(k, p);
      if (countries) { const c = countryOf(v.ll, countries); if (c) cs.add(c); }
    }
  }
  return { days: days.length, total, byMode, places: [...places.values()].sort((a, b) => b.n - a.n), countries: [...cs].sort() };
}

export function gpx(days) {
  const esc = (s) => String(s).replace(/[<&>"]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '>': '&gt;', '"': '&quot;' }[c]));
  const wpts = [], trks = [];
  for (const d of days) {
    for (const v of d.visits) wpts.push(`<wpt lat="${v.ll[0]}" lon="${v.ll[1]}">${v.start ? `<time>${v.start.toISOString()}</time>` : ''}<name>${esc(v.name || v.type || 'Visit')}</name></wpt>`);
    const segs = d.moves.map((m) => m.path.map((p) => `<trkpt lat="${p[0]}" lon="${p[1]}"/>`).join(''));
    if (d.points.length) segs.push(d.points.map((p) => `<trkpt lat="${p.ll[0]}" lon="${p.ll[1]}"><time>${p.t.toISOString()}</time></trkpt>`).join(''));
    if (segs.length) trks.push(`<trk><name>${d.key}</name>${segs.map((s) => `<trkseg>${s}</trkseg>`).join('')}</trk>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Placetrail" xmlns="http://www.topografix.com/GPX/1/1">${wpts.join('')}${trks.join('')}</gpx>\n`;
}
export function kml(days) {
  const esc = (s) => String(s).replace(/[<&>]/g, (c) => ({ '<': '&lt;', '&': '&amp;', '>': '&gt;' }[c]));
  const pm = [];
  for (const d of days) {
    for (const v of d.visits) pm.push(`<Placemark><name>${esc(v.name || v.type || 'Visit')}</name>${v.start ? `<TimeStamp><when>${v.start.toISOString()}</when></TimeStamp>` : ''}<Point><coordinates>${v.ll[1]},${v.ll[0]}</coordinates></Point></Placemark>`);
    for (const m of d.moves) pm.push(`<Placemark><name>${d.key} ${m.mode}</name><LineString><coordinates>${m.path.map((p) => `${p[1]},${p[0]}`).join(' ')}</coordinates></LineString></Placemark>`);
    if (d.points.length > 1) pm.push(`<Placemark><name>${d.key}</name><LineString><coordinates>${d.points.map((p) => `${p.ll[1]},${p.ll[0]}`).join(' ')}</coordinates></LineString></Placemark>`);
  }
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>Placetrail</name>${pm.join('')}</Document></kml>\n`;
}
