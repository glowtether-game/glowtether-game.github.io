// Apple Health export.xml -> daily totals and workouts, read in pieces (the file can be several GB). No DOM: tested in Node.
// <Record type="HKQuantityTypeIdentifierStepCount" sourceName="iPhone" unit="count" startDate="2024-01-01 10:00:00 +0900" endDate="…" value="120"/>
// <Workout workoutActivityType="HKWorkoutActivityTypeRunning" duration="30.5" durationUnit="min" totalDistance="5.01" totalDistanceUnit="km" totalEnergyBurned="300" …>
//   <WorkoutStatistics type="HKQuantityTypeIdentifierDistanceWalkingRunning" sum="5.01" unit="km"/>   (newer exports put the totals here)
//   <WorkoutRoute …><FileReference path="/workout-routes/route_2024-01-01_10.00am.gpx"/></WorkoutRoute>
// </Workout>
// The day of a record is the local date written in its date (what the phone showed).

const ATTR = /([\w:]+)="([^"]*)"/g;
const unEnt = (s) => (s.includes('&') ? s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&') : s);
export function attrs(s) { const o = {}; let m; ATTR.lastIndex = 0; while ((m = ATTR.exec(s))) o[m[1]] = unEnt(m[2]); return o; }

/** "2024-01-01 10:00:00 +0900" -> ms since 1970 (UTC) */
export function hkTime(s) {
  const m = String(s || '').match(/^(\d{4})-(\d\d)-(\d\d) (\d\d):(\d\d):(\d\d)\s*([+-])(\d\d)(\d\d)/);
  if (!m) return NaN;
  return Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]) - (m[7] === '-' ? -1 : 1) * (+m[8] * 60 + +m[9]) * 60000;
}

const SUM = { HKQuantityTypeIdentifierStepCount: 'steps', HKQuantityTypeIdentifierDistanceWalkingRunning: 'distance', HKQuantityTypeIdentifierActiveEnergyBurned: 'energy', HKQuantityTypeIdentifierFlightsClimbed: 'flights' };
const AVG = { HKQuantityTypeIdentifierHeartRate: 'hr', HKQuantityTypeIdentifierRestingHeartRate: 'rhr', HKQuantityTypeIdentifierOxygenSaturation: 'spo2' };
const LAST = { HKQuantityTypeIdentifierBodyMass: 'weight' };
const ASLEEP = /^HKCategoryValueSleepAnalysisAsleep/;
export const TYPES = { ...SUM, ...AVG, ...LAST, HKCategoryTypeIdentifierSleepAnalysis: 'sleep' };

/**
 * Collector: feed(textChunk) many times, then done(). Keeps only daily totals, so memory stays small.
 * Daily steps etc.: summed per source, then the biggest source of the day is used (iPhone and Watch count the same steps).
 */
export function collector() {
  let buf = '', cur = null;
  const sums = new Map();   // kind -> Map(day -> Map(source -> sum))
  const avgs = new Map();   // kind -> Map(day -> { n, sum, min, max })
  const lasts = new Map();  // kind -> Map(day -> { t, v, unit })
  const sleep = new Map();  // night -> [[start, end]]  (night = the date of the end time)
  const units = {}; const counts = {};
  const workouts = []; let exportDate = '', locale = '', records = 0;
  const day = (s) => s.slice(0, 10);
  function onTag(name, a, closed) {
    if (name === 'Record') {
      records++;
      const type = a.type; counts[type] = (counts[type] || 0) + 1;
      const k = TYPES[type];
      if (k && a.unit) units[k] = a.unit;
      if (SUM[type]) { const v = +a.value; if (!isFinite(v)) return; const m = sums.get(k) || new Map(); sums.set(k, m); const d = day(a.startDate); const s = m.get(d) || new Map(); m.set(d, s); s.set(a.sourceName || '', (s.get(a.sourceName || '') || 0) + v); }
      else if (AVG[type]) { const v = +a.value; if (!isFinite(v)) return; const m = avgs.get(k) || new Map(); avgs.set(k, m); const d = day(a.startDate); const r = m.get(d) || { n: 0, sum: 0, min: Infinity, max: -Infinity }; m.set(d, r); r.n++; r.sum += v; r.min = Math.min(r.min, v); r.max = Math.max(r.max, v); }
      else if (LAST[type]) { const v = +a.value; if (!isFinite(v)) return; const m = lasts.get(k) || new Map(); lasts.set(k, m); const d = day(a.startDate); const t = hkTime(a.startDate); const r = m.get(d); if (!r || t >= r.t) m.set(d, { t, v, unit: a.unit || '' }); }
      else if (type === 'HKCategoryTypeIdentifierSleepAnalysis' && ASLEEP.test(a.value || '')) { const s = hkTime(a.startDate), e = hkTime(a.endDate); if (e > s) { const d = day(a.endDate); (sleep.get(d) || sleep.set(d, []).get(d)).push([s, e]); } }
    } else if (name === 'Workout') {
      cur = { type: String(a.workoutActivityType || '').replace(/^HKWorkoutActivityType/, ''), start: a.startDate || '', end: a.endDate || '', minutes: a.durationUnit === 'min' ? +a.duration : a.durationUnit === 'hr' ? +a.duration * 60 : a.durationUnit === 's' ? +a.duration / 60 : +a.duration || 0,
        distance: a.totalDistance ? +a.totalDistance : null, distanceUnit: a.totalDistanceUnit || '', energy: a.totalEnergyBurned ? +a.totalEnergyBurned : null, energyUnit: a.totalEnergyBurnedUnit || '', source: a.sourceName || '', route: '' };
      workouts.push(cur); if (closed) cur = null;
    } else if (cur && name === 'WorkoutStatistics') {
      if (/Distance/.test(a.type || '') && cur.distance == null && a.sum) { cur.distance = +a.sum; cur.distanceUnit = a.unit || ''; }
      if (/ActiveEnergyBurned/.test(a.type || '') && cur.energy == null && a.sum) { cur.energy = +a.sum; cur.energyUnit = a.unit || ''; }
    } else if (cur && name === 'FileReference') cur.route = a.path || '';
    else if (name === 'ExportDate') exportDate = a.value || '';
    else if (name === 'HealthData') locale = a.locale || '';
  }
  return {
    feed(chunk) {
      buf += chunk;
      let i = 0;
      for (;;) {
        const lt = buf.indexOf('<', i); if (lt < 0) { i = buf.length; break; }
        const gt = buf.indexOf('>', lt); if (gt < 0) { i = lt; break; }
        const c = buf.charCodeAt(lt + 1);
        if (c === 47) { if (buf.startsWith('</Workout', lt)) cur = null; }  // "</"
        else if (c !== 33 && c !== 63) { // not "<!" or "<?"
          let sp = lt + 1; while (sp < gt && buf.charCodeAt(sp) > 32 && buf.charCodeAt(sp) !== 47) sp++;
          const name = buf.slice(lt + 1, sp);
          if (name === 'Record' || name === 'Workout' || name === 'WorkoutStatistics' || name === 'FileReference' || name === 'ExportDate' || name === 'HealthData') onTag(name, attrs(buf.slice(sp, gt)), buf.charCodeAt(gt - 1) === 47);
        } else if (buf.startsWith('<!DOCTYPE', lt)) { // the DTD holds "<!ELEMENT …>" lines inside [ … ]>
          const end = buf.indexOf(']>', lt); if (end < 0) { i = lt; break; } i = end + 2; continue;
        }
        i = gt + 1;
      }
      buf = buf.slice(i);
    },
    done() {
      const daily = {};
      for (const [k, m] of sums) daily[k] = [...m].map(([d, s]) => [d, Math.max(...s.values())]).sort();
      for (const [k, m] of avgs) daily[k] = [...m].map(([d, r]) => [d, r.sum / r.n, r.min, r.max]).sort();
      for (const [k, m] of lasts) daily[k] = [...m].map(([d, r]) => [d, r.v]).sort();
      daily.sleep = [...sleep].map(([d, iv]) => [d, union(iv) / 3600000]).sort();
      workouts.sort((a, b) => (a.start < b.start ? -1 : 1));
      return { daily, units, workouts, exportDate, locale, records, counts };
    },
  };
}

/** Total length of the union of [start, end] intervals. */
export function union(iv) {
  const a = [...iv].sort((x, y) => x[0] - y[0]); let total = 0, s = null, e = null;
  for (const [x, y] of a) { if (s === null) { s = x; e = y; } else if (x <= e) e = Math.max(e, y); else { total += e - s; s = x; e = y; } }
  if (s !== null) total += e - s;
  return total;
}

/** Keep the rows of a daily series from day `from` (YYYY-MM-DD) on. */
export const since = (rows, from) => (from ? rows.filter((r) => r[0] >= from) : rows);

/** The first day of the last 12 months, counted back from the newest day in the data. */
export function last12From(daily) {
  let newest = '';
  for (const rows of Object.values(daily)) if (rows.length && rows[rows.length - 1][0] > newest) newest = rows[rows.length - 1][0];
  if (!newest) return '';
  const [y, m, d] = newest.split('-').map(Number);
  const t = new Date(Date.UTC(y - 1, m - 1, d + 1));
  return t.toISOString().slice(0, 10);
}

/** Group daily rows by month: average of value per month (steps per day, hours of sleep per night …). */
export function monthly(rows) {
  const m = new Map();
  for (const r of rows) { const k = r[0].slice(0, 7); const x = m.get(k) || [0, 0]; x[0] += r[1]; x[1]++; m.set(k, x); }
  return [...m].sort().map(([k, [s, n]]) => [k, s / n]);
}

/** Raw rows of one record type, for the CSV (second pass over the file). */
export function rawCollector(type) {
  let buf = ''; const rows = [['start', 'end', 'value', 'unit', 'source']];
  return {
    feed(chunk) {
      buf += chunk; let i = 0;
      for (;;) {
        const lt = buf.indexOf('<Record ', i); if (lt < 0) { i = Math.max(i, buf.length - 8); break; }
        const gt = buf.indexOf('>', lt); if (gt < 0) { i = lt; break; }
        const s = buf.slice(lt + 8, gt);
        if (s.includes(`type="${type}"`)) { const a = attrs(s); rows.push([a.startDate, a.endDate, a.value, a.unit || '', a.sourceName || '']); }
        i = gt + 1;
      }
      buf = buf.slice(i);
    },
    done: () => rows,
  };
}
