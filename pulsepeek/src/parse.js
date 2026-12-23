// Samsung Health "Download personal data" (Settings › Download personal data): a folder of CSVs named com.samsung.(s)health.<type>.<time>.csv.
// The first line of each CSV names the data type; columns may carry the type as a prefix. Times are UTC with a time_offset ("UTC+0900").
import { textOf, parseCsv, expand, base, tally, byKey, round2 } from '../vendor/util.js';

const offs = (s) => { const m = String(s || '').match(/UTC([+-])(\d\d)(\d\d)/); return m ? (m[1] === '-' ? -1 : 1) * (+m[2] * 60 + +m[3]) * 60000 : 0; };
/** the local wall-clock time of a Samsung row, as a Date whose UTC fields are that local time */
const local = (t, off) => { const d = new Date(String(t).replace(' ', 'T') + (/[zZ]|[+-]\d\d:?\d\d$/.test(t) ? '' : 'Z')); return isNaN(d) ? null : new Date(+d + offs(off)); };
const dayOf = (d) => (d ? d.toISOString().slice(0, 10) : '');
export function readSamsung(text) {
  const rows = parseCsv(text.replace(/^\ufeff/, '')); if (rows.length < 2) return null;
  const type = String(rows[0][0] || '').trim(); const head = rows[1].map((h) => String(h).trim().replace(/^com\.samsung\.(s?health)\.[a-z_.]+?\.(?=[a-z_]+$)/, ''));
  const objs = rows.slice(2).filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i]])));
  return { type, rows: objs };
}
const EX = { 1001: 'Walking', 1002: 'Running', 11007: 'Cycling', 13001: 'Hiking', 14001: 'Swimming', 15006: 'Elliptical', 15005: 'Rowing machine', 10007: 'Yoga', 0: 'Other' };
export async function parse(list) {
  const files = await expand(list, (p) => /com\.samsung\.[a-z_.]+\.\d+\.csv$/i.test(p) || /com\.samsung\..*\.csv$/i.test(p));
  if (!files.length) return null;
  const days = new Map(); const D = (k) => { if (!days.has(k)) days.set(k, { date: k, steps: 0, km: 0, kcal: 0, hrAvg: null, hrN: 0, sleep: null, weight: null, workouts: 0 }); return days.get(k); };
  const exercise = []; const weights = []; let any = false; const kinds = {};
  for (const { path, file } of files) {
    const r = readSamsung(await textOf(file)); if (!r) continue; const t = r.type.replace(/^com\.samsung\.(s?health)\./, ''); kinds[t] = (kinds[t] || 0) + r.rows.length;
    if (/pedometer_day_summary|step_daily_trend/.test(t)) { for (const x of r.rows) { const d = x.day_time ? new Date(+x.day_time) : null; if (!d) continue; const k = dayOf(d); const row = D(k); const st = +x.step_count || 0; if (st >= row.steps) { row.steps = st; row.km = round2((+x.distance || 0) / 1000); row.kcal = Math.round(+x.calorie || 0); } any = true; } }
    else if (/^heart_rate$|tracker\.heart_rate/.test(t)) { for (const x of r.rows) { const d = local(x.start_time, x.time_offset); const v = +x.heart_rate; if (!d || !v) continue; const row = D(dayOf(d)); row.hrAvg = ((row.hrAvg || 0) * row.hrN + v) / (row.hrN + 1); row.hrN++; any = true; } }
    else if (/^sleep$/.test(t)) { for (const x of r.rows) { const s = local(x.start_time, x.time_offset), e = local(x.end_time, x.time_offset); if (!s || !e) continue; const row = D(dayOf(e)); row.sleep = (row.sleep || 0) + Math.round((e - s) / 60000); any = true; } }
    else if (/^weight$/.test(t)) { for (const x of r.rows) { const d = local(x.start_time, x.time_offset); if (!d || !x.weight) continue; weights.push({ time: d, weight: +x.weight, fat: x.body_fat ? +x.body_fat : '', muscle: x.skeletal_muscle_mass ? +x.skeletal_muscle_mass : '' }); D(dayOf(d)).weight = +x.weight; any = true; } }
    else if (/^exercise$/.test(t)) { for (const x of r.rows) { const d = local(x.start_time, x.time_offset); if (!d) continue; exercise.push({ time: d, name: EX[x.exercise_type] || `Type ${x.exercise_type}`, min: Math.round((+x.duration || 0) / 60000), kcal: Math.round(+x.calorie || 0), km: x.distance ? round2(+x.distance / 1000) : '', hr: x.mean_heart_rate ? Math.round(+x.mean_heart_rate) : '' }); D(dayOf(d)).workouts++; any = true; } }
  }
  if (!any) return null;
  const rows = [...days.values()].sort((a, b) => (a.date < b.date ? 1 : -1)); for (const r of rows) { r.hrAvg = r.hrAvg == null ? null : Math.round(r.hrAvg); delete r.hrN; }
  const withSteps = rows.filter((r) => r.steps > 0); const avg = (a, k) => (a.length ? Math.round(a.reduce((s, r) => s + r[k], 0) / a.length) : 0);
  exercise.sort((a, b) => b.time - a.time); weights.sort((a, b) => a.time - b.time);
  return { days: rows, exercise, weights, kinds: Object.entries(kinds).sort((a, b) => b[1] - a[1]), avgSteps: avg(withSteps, 'steps'), avgSleep: avg(rows.filter((r) => r.sleep), 'sleep'), best: [...withSteps].sort((a, b) => b.steps - a.steps)[0] || null, perMonth: byKey(tally(withSteps, (r) => r.date.slice(0, 7), (r) => r.steps)).map(([k, v]) => [k, Math.round(v / withSteps.filter((r) => r.date.startsWith(k)).length)]), workoutKinds: byKey(tally(exercise, (e) => e.name)).sort((a, b) => b[1] - a[1]) };
}
