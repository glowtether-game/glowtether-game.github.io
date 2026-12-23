// Fitbit data from Google Takeout ("Fitbit/Global Export Data/*.json") or the old fitbit.com account archive:
// steps-*, distance-* (cm), calories-*, resting_heart_rate-*, sleep-*, exercise-*, weight-*.
import { textOf, expand, base, tally, byKey, round2 } from '../vendor/util.js';

/** "01/31/24 23:59:00" (Fitbit, month first) -> Date */
export function fbDate(s) { const m = String(s || '').match(/^(\d{2})\/(\d{2})\/(\d{2,4})(?: (\d{2}):(\d{2}):(\d{2}))?/); if (m) return new Date((m[3].length === 2 ? 2000 : 0) + +m[3], m[1] - 1, +m[2], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)); const d = new Date(String(s).replace(' ', 'T')); return isNaN(d) ? null : d; }
const day = (d) => (d ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` : '');
export async function parse(list) {
  const files = await expand(list, (p) => /(steps|distance|calories|resting_heart_rate|sleep|exercise|weight)-[\d-]+\.json$/i.test(p));
  if (!files.length) return null;
  const days = new Map(); const D = (k) => { if (!days.has(k)) days.set(k, { date: k, steps: 0, km: 0, kcal: 0, rhr: null, sleep: null, deep: null, rem: null, workouts: 0 }); return days.get(k); };
  const exercise = []; const weight = []; const seen = new Set();
  for (const { path, file } of files) {
    const kind = base(path).replace(/-[\d-]+\.json$/i, '').toLowerCase(); let arr; try { arr = JSON.parse(await textOf(file)); } catch (e) { continue; } if (!Array.isArray(arr)) continue;
    for (const x of arr) {
      if (kind === 'steps') D(day(fbDate(x.dateTime))).steps += +x.value || 0;
      else if (kind === 'distance') D(day(fbDate(x.dateTime))).km += (+x.value || 0) / 100000;
      else if (kind === 'calories') D(day(fbDate(x.dateTime))).kcal += +x.value || 0;
      else if (kind === 'resting_heart_rate') { if (x.value?.value) D(day(fbDate(x.dateTime))).rhr = Math.round(x.value.value); }
      else if (kind === 'sleep') { if (seen.has('s' + x.logId)) continue; seen.add('s' + x.logId); const r = D(x.dateOfSleep); r.sleep = (r.sleep || 0) + (+x.minutesAsleep || 0); const s = x.levels?.summary || {}; if (s.deep) r.deep = (r.deep || 0) + s.deep.minutes; if (s.rem) r.rem = (r.rem || 0) + s.rem.minutes; }
      else if (kind === 'exercise') { if (seen.has('e' + x.logId)) continue; seen.add('e' + x.logId); const t = fbDate(x.startTime); exercise.push({ time: t, name: x.activityName, min: Math.round((+x.duration || 0) / 60000), kcal: +x.calories || 0, steps: +x.steps || 0, km: x.distance != null ? round2(x.distanceUnit === 'Mile' ? x.distance * 1.609344 : +x.distance) : '', hr: x.averageHeartRate || '' }); D(day(t)).workouts++; }
      else if (kind === 'weight') weight.push({ time: fbDate(x.date + ' ' + (x.time || '00:00:00')), weight: +x.weight, bmi: +x.bmi || '', fat: x.fat || '' });
    }
  }
  const rows = [...days.values()].filter((r) => r.date).sort((a, b) => (a.date < b.date ? 1 : -1));
  for (const r of rows) { r.km = round2(r.km); r.kcal = Math.round(r.kcal); }
  if (!rows.length && !exercise.length) return null;
  exercise.sort((a, b) => (b.time || 0) - (a.time || 0));
  const withSteps = rows.filter((r) => r.steps > 0); const withSleep = rows.filter((r) => r.sleep);
  const avg = (a, k) => (a.length ? Math.round(a.reduce((s, r) => s + r[k], 0) / a.length) : 0);
  return { days: rows, exercise, weight: weight.sort((a, b) => (a.time || 0) - (b.time || 0)), avgSteps: avg(withSteps, 'steps'), avgSleep: avg(withSleep, 'sleep'), best: [...withSteps].sort((a, b) => b.steps - a.steps)[0] || null,
    perMonth: byKey(tally(withSteps, (r) => r.date.slice(0, 7), (r) => r.steps)).map(([k, v]) => [k, Math.round(v / withSteps.filter((r) => r.date.startsWith(k)).length)]), kinds: byKey(tally(exercise, (e) => e.name)).sort((a, b) => b[1] - a[1]) };
}
