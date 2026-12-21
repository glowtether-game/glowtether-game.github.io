// A small reader for Garmin FIT activity files (.fit), written from the public FIT protocol description:
// header (12 or 14 bytes, ".FIT"), definition and data messages, compressed timestamps, developer fields, CRC, chained files.
// Only the messages an activity viewer needs are turned into objects: file_id, session, lap, record, sport.

const FIT_EPOCH = 631065600; // 1989-12-31T00:00:00Z in Unix seconds
const CRC_TABLE = [0x0000, 0xcc01, 0xd801, 0x1400, 0xf001, 0x3c00, 0x2800, 0xe401, 0xa001, 0x6c00, 0x7800, 0xb401, 0x5000, 0x9c01, 0x8801, 0x4400];
export function crc16(u8, start = 0, end = u8.length) {
  let crc = 0;
  for (let i = start; i < end; i++) {
    const b = u8[i];
    let tmp = CRC_TABLE[crc & 0xf]; crc = (crc >> 4) & 0x0fff; crc = crc ^ tmp ^ CRC_TABLE[b & 0xf];
    tmp = CRC_TABLE[crc & 0xf]; crc = (crc >> 4) & 0x0fff; crc = crc ^ tmp ^ CRC_TABLE[(b >> 4) & 0xf];
  }
  return crc;
}

// base type -> [size, reader name, invalid value]
const BASE = {
  0x00: [1, 'u8', 0xff], 0x01: [1, 's8', 0x7f], 0x02: [1, 'u8', 0xff], 0x83: [2, 's16', 0x7fff], 0x84: [2, 'u16', 0xffff], 0x85: [4, 's32', 0x7fffffff], 0x86: [4, 'u32', 0xffffffff],
  0x07: [1, 'str', null], 0x88: [4, 'f32', null], 0x89: [8, 'f64', null], 0x0a: [1, 'u8', 0], 0x8b: [2, 'u16', 0], 0x8c: [4, 'u32', 0], 0x0d: [1, 'u8', null],
  0x8e: [8, 's64', null], 0x8f: [8, 'u64', null], 0x90: [8, 'u64', 0],
};
function readVal(dv, at, size, base, le) {
  const bt = BASE[base] || BASE[0x0d];
  if (bt[1] === 'str') { let s = ''; const b = []; for (let i = 0; i < size; i++) { const c = dv.getUint8(at + i); if (!c) break; b.push(c); } try { s = new TextDecoder().decode(new Uint8Array(b)); } catch (e) {} return s || null; }
  if (size < bt[0]) return null;
  let v;
  switch (bt[1]) {
    case 'u8': v = dv.getUint8(at); break; case 's8': v = dv.getInt8(at); break; case 'u16': v = dv.getUint16(at, le); break; case 's16': v = dv.getInt16(at, le); break;
    case 'u32': v = dv.getUint32(at, le); break; case 's32': v = dv.getInt32(at, le); break; case 'f32': v = dv.getFloat32(at, le); if (isNaN(v)) return null; break; case 'f64': v = dv.getFloat64(at, le); if (isNaN(v)) return null; break;
    case 's64': case 'u64': v = Number(bt[1] === 's64' ? dv.getBigInt64(at, le) : dv.getBigUint64(at, le)); break;
  }
  return bt[2] !== null && v === bt[2] ? null : v;
}

/** bytes -> { messages: [{ num, f: { fieldNum: value } }], crcOk, files } */
export function decodeFit(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const messages = []; let pos = 0, crcOk = true, files = 0;
  while (pos + 12 <= u8.length) {
    const hs = u8[pos];
    if ((hs !== 12 && hs !== 14) || String.fromCharCode(u8[pos + 8], u8[pos + 9], u8[pos + 10], u8[pos + 11]) !== '.FIT') { if (!files) throw new Error('Not a FIT file'); break; }
    const dataSize = dv.getUint32(pos + 4, true);
    const start = pos + hs, end = start + dataSize;
    if (end > u8.length) throw new Error('The FIT file is cut off');
    if (end + 2 <= u8.length) { const want = dv.getUint16(end, true); if (want !== 0 && crc16(u8, pos, end) !== want) crcOk = false; }
    const defs = new Map(); let p = start, lastTs = null;
    while (p < end) {
      const h = u8[p++];
      if (h & 0x80) { // compressed timestamp header
        const local = (h >> 5) & 3, off = h & 0x1f; const d = defs.get(local); if (!d) throw new Error('Bad FIT data');
        if (lastTs !== null) { let ts = (lastTs & ~0x1f) + off; if (off < (lastTs & 0x1f)) ts += 0x20; lastTs = ts; }
        const m = readData(d); if (lastTs !== null) m.f[253] = lastTs; messages.push(m); continue;
      }
      const local = h & 0x0f;
      if (h & 0x40) { // definition
        const le = u8[p + 1] === 0; const num = dv.getUint16(p + 2, le); const n = u8[p + 4]; p += 5;
        const fields = []; for (let i = 0; i < n; i++, p += 3) fields.push([u8[p], u8[p + 1], u8[p + 2]]);
        let dev = 0; if (h & 0x20) { const dn = u8[p++]; for (let i = 0; i < dn; i++, p += 3) dev += u8[p + 1]; }
        defs.set(local, { le, num, fields, dev });
        continue;
      }
      const d = defs.get(local); if (!d) throw new Error('Bad FIT data (message before its definition)');
      const m = readData(d); if (m.f[253] !== undefined && m.f[253] !== null) lastTs = m.f[253]; messages.push(m);
    }
    function readData(d) {
      const f = {};
      for (const [num, size, base] of d.fields) { f[num] = readVal(dv, p, size, base, d.le); p += size; }
      p += d.dev; return { num: d.num, f };
    }
    files++; pos = end + 2;
  }
  return { messages, crcOk, files };
}

const SPORT = { 0: 'Workout', 1: 'Run', 2: 'Ride', 3: 'Transition', 4: 'Workout', 5: 'Swim', 6: 'Basketball', 7: 'Soccer', 8: 'Tennis', 10: 'Workout', 11: 'Walk', 12: 'Ski', 13: 'Ski', 15: 'Row', 16: 'Mountaineering', 17: 'Hike', 18: 'Multisport', 19: 'Paddle', 20: 'Flying', 21: 'E-bike', 23: 'Boating', 24: 'Drive', 25: 'Golf', 37: 'SUP', 41: 'Kayak', 43: 'Climb' };
export const sportName = (n) => SPORT[n] || 'Workout';
const deg = (sc) => (sc === null || sc === undefined ? null : sc * (180 / 2 ** 31));
const tsOf = (v) => (v === null || v === undefined ? null : new Date((v + FIT_EPOCH) * 1000));
const sc = (v, s, o = 0) => (v === null || v === undefined ? null : v / s - o);

/** FIT bytes -> activity { start, sport, points, totals, laps, device } */
export function fitActivity(u8) {
  const { messages, crcOk } = decodeFit(u8);
  const points = [], laps = []; let session = null, fileId = null, sportMsg = null;
  for (const m of messages) {
    const f = m.f;
    if (m.num === 20) {
      const t = tsOf(f[253]); if (!t) continue;
      points.push({ t, lat: deg(f[0]), lon: deg(f[1]), ele: f[78] != null ? sc(f[78], 5, 500) : sc(f[2], 5, 500), hr: f[3], cad: f[4], dist: sc(f[5], 100), speed: f[73] != null ? sc(f[73], 1000) : sc(f[6], 1000), power: f[7], temp: f[13] });
    } else if (m.num === 18 && !session) session = f;
    else if (m.num === 19) laps.push({ start: tsOf(f[2]), time: sc(f[7], 1000), dist: sc(f[9], 100) });
    else if (m.num === 0 && !fileId) fileId = f;
    else if (m.num === 12 && !sportMsg) sportMsg = f;
  }
  for (const pt of points) { if (pt.lat === null || pt.lon === null || Math.abs(pt.lat) > 90) { pt.lat = null; pt.lon = null; } }
  const sport = session && session[5] != null ? sportName(session[5]) : sportMsg && sportMsg[0] != null ? sportName(sportMsg[0]) : 'Workout';
  const tot = totalsOf(points);
  if (session) {
    if (session[9] != null) tot.distance = session[9] / 100;
    if (session[7] != null) tot.elapsed = session[7] / 1000;
    if (session[8] != null) tot.moving = session[8] / 1000;
    if (session[22] != null) tot.ascent = session[22];
    if (session[16] != null) tot.avgHr = session[16];
    if (session[17] != null) tot.maxHr = session[17];
    if (session[11] != null) tot.calories = session[11];
  }
  const start = (session && tsOf(session[2])) || points[0]?.t || (fileId && tsOf(fileId[4])) || null;
  return { start, sport, points, laps, totals: tot, crcOk, device: fileId ? { manufacturer: fileId[1], product: fileId[2] } : null };
}

const R = 6371008.8;
export function haversine(a, b) {
  const toR = Math.PI / 180, dLat = (b.lat - a.lat) * toR, dLon = (b.lon - a.lon) * toR;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(x)));
}
/** Totals from the points (used when a file has no summary): distance, time, climb, heart rate. Fills pt.dist when missing. */
export function totalsOf(points) {
  let dist = 0, asc = 0, prev = null, lastEle = null, hrs = [], moving = 0;
  const hasDist = points.some((p) => p.dist != null);
  for (const p of points) {
    if (!hasDist && prev && p.lat != null && prev.lat != null) dist += haversine(prev, p);
    if (!hasDist) p.dist = dist;
    if (p.ele != null) { if (lastEle != null && p.ele - lastEle > 0) asc += p.ele - lastEle; lastEle = p.ele; }
    if (p.hr) hrs.push(p.hr);
    if (prev && p.t && prev.t) { const dt = (p.t - prev.t) / 1000; const dd = (p.dist ?? 0) - (prev.dist ?? 0); if (dt > 0 && dt < 30 && dd / dt > 0.3) moving += dt; }
    prev = p;
  }
  const first = points[0], last = points[points.length - 1];
  return { distance: hasDist ? last?.dist || 0 : dist, elapsed: first && last ? (last.t - first.t) / 1000 : 0, moving, ascent: Math.round(asc),
    avgHr: hrs.length ? Math.round(hrs.reduce((a, x) => a + x, 0) / hrs.length) : null, maxHr: hrs.length ? Math.max(...hrs) : null, calories: null };
}

// ---------- writing ----------
const xesc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export function toGpx(a, name = '') {
  const pts = a.points.filter((p) => p.lat != null);
  const tp = pts.map((p) => `<trkpt lat="${p.lat.toFixed(7)}" lon="${p.lon.toFixed(7)}">${p.ele != null ? `<ele>${p.ele.toFixed(1)}</ele>` : ''}<time>${p.t.toISOString()}</time>${p.hr || p.cad ? `<extensions><gpxtpx:TrackPointExtension>${p.hr ? `<gpxtpx:hr>${p.hr}</gpxtpx:hr>` : ''}${p.cad ? `<gpxtpx:cad>${p.cad}</gpxtpx:cad>` : ''}</gpxtpx:TrackPointExtension></extensions>` : ''}</trkpt>`).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="Fitpeek" xmlns="http://www.topografix.com/GPX/1/1" xmlns:gpxtpx="http://www.garmin.com/xmlschemas/TrackPointExtension/v1">\n<metadata>${a.start ? `<time>${a.start.toISOString()}</time>` : ''}</metadata>\n<trk><name>${xesc(name || a.name || a.sport)}</name><type>${xesc(a.sport)}</type><trkseg>\n${tp}\n</trkseg></trk>\n</gpx>\n`;
}
const TCX_SPORT = { Run: 'Running', Ride: 'Biking', 'E-bike': 'Biking' };
export function toTcx(a) {
  const tp = a.points.map((p) => `<Trackpoint><Time>${p.t.toISOString()}</Time>${p.lat != null ? `<Position><LatitudeDegrees>${p.lat.toFixed(7)}</LatitudeDegrees><LongitudeDegrees>${p.lon.toFixed(7)}</LongitudeDegrees></Position>` : ''}${p.ele != null ? `<AltitudeMeters>${p.ele.toFixed(1)}</AltitudeMeters>` : ''}${p.dist != null ? `<DistanceMeters>${p.dist.toFixed(1)}</DistanceMeters>` : ''}${p.hr ? `<HeartRateBpm><Value>${p.hr}</Value></HeartRateBpm>` : ''}${p.cad ? `<Cadence>${p.cad}</Cadence>` : ''}</Trackpoint>`).join('\n');
  const st = (a.start || a.points[0]?.t || new Date(0)).toISOString();
  return `<?xml version="1.0" encoding="UTF-8"?>\n<TrainingCenterDatabase xmlns="http://www.garmin.com/xmlschemas/TrainingCenterDatabase/v2"><Activities><Activity Sport="${TCX_SPORT[a.sport] || 'Other'}"><Id>${st}</Id><Lap StartTime="${st}"><TotalTimeSeconds>${(a.totals.elapsed || 0).toFixed(1)}</TotalTimeSeconds><DistanceMeters>${(a.totals.distance || 0).toFixed(1)}</DistanceMeters>${a.totals.calories ? `<Calories>${a.totals.calories}</Calories>` : '<Calories>0</Calories>'}<Intensity>Active</Intensity><TriggerMethod>Manual</TriggerMethod><Track>\n${tp}\n</Track></Lap></Activity></Activities></TrainingCenterDatabase>\n`;
}
export function toCsvRows(a) {
  return [['time', 'latitude', 'longitude', 'elevation_m', 'distance_m', 'speed_m_s', 'heart_rate', 'cadence', 'power'],
    ...a.points.map((p) => [p.t.toISOString(), p.lat?.toFixed(7) ?? '', p.lon?.toFixed(7) ?? '', p.ele?.toFixed(1) ?? '', p.dist?.toFixed(1) ?? '', p.speed?.toFixed(3) ?? '', p.hr ?? '', p.cad ?? '', p.power ?? ''])];
}

/** Totals per year (and sport): [{ year, sport, count, distance, time, ascent }] */
export function yearTotals(acts) {
  const m = new Map();
  for (const a of acts) { if (!a.start) continue; const k = a.start.getFullYear() + '|' + a.sport; if (!m.has(k)) m.set(k, { year: a.start.getFullYear(), sport: a.sport, count: 0, distance: 0, time: 0, ascent: 0 }); const g = m.get(k); g.count++; g.distance += a.totals.distance || 0; g.time += a.totals.moving || a.totals.elapsed || 0; g.ascent += a.totals.ascent || 0; }
  return [...m.values()].sort((a, b) => b.year - a.year || b.distance - a.distance);
}
