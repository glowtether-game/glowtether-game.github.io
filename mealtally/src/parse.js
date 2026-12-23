// MyFitnessPal "Export Data" zip: Nutrition-Summary, Exercise-Summary and Measurement-Summary CSV files -> daily totals, averages, weight.
import { textOf, csvObjects, pick, parseDate, round2, tally, byKey, expand, ymd } from '../vendor/util.js';

const num = (v) => parseFloat(String(v).replace(/,/g, '')) || 0;
export const NUTR = [['kcal', 'Calories'], ['fat', 'Fat (g)'], ['carbs', 'Carbohydrates (g)'], ['protein', 'Protein (g)'], ['sugar', 'Sugar'], ['fiber', 'Fiber'], ['sodium', 'Sodium (mg)'], ['satfat', 'Saturated Fat'], ['chol', 'Cholesterol']];
export function readFile(name, text) {
  const { head, rows } = csvObjects(text);
  if (/nutrition/i.test(name) || head.includes('Meal')) return { kind: 'meals', rows: rows.map((r) => { const o = { date: parseDate(pick(r, 'Date')), meal: pick(r, 'Meal'), note: pick(r, 'Note') }; for (const [k, c] of NUTR) o[k] = num(pick(r, c)); return o; }) };
  if (/exercise/i.test(name) || head.includes('Exercise')) return { kind: 'exercise', rows: rows.map((r) => ({ date: parseDate(pick(r, 'Date')), name: pick(r, 'Exercise'), type: pick(r, 'Type'), kcal: num(pick(r, 'Exercise Calories')), min: num(pick(r, 'Exercise Minutes')), steps: num(pick(r, 'Steps')) })) };
  if (/measurement/i.test(name) || head.includes('Weight')) return { kind: 'weight', rows: rows.map((r) => ({ date: parseDate(pick(r, 'Date')), weight: num(pick(r, 'Weight')), fat: num(pick(r, 'Body Fat %', 'Body Fat')) })) };
  return null;
}
export async function parse(list) {
  const files = await expand(list, (p) => /\.csv$/i.test(p));
  const d = { meals: [], exercise: [], weight: [] };
  for (const { path, file } of files) { const r = readFile(path, await textOf(file)); if (r) d[r.kind].push(...r.rows.filter((x) => x.date && !isNaN(x.date))); }
  if (!d.meals.length && !d.exercise.length && !d.weight.length) return null;
  const byDay = new Map();
  for (const m of d.meals) { const k = ymd(m.date); if (!byDay.has(k)) { const o = { date: k }; for (const [n] of NUTR) o[n] = 0; byDay.set(k, o); } const o = byDay.get(k); for (const [n] of NUTR) o[n] += m[n]; }
  for (const e of d.exercise) { const k = ymd(e.date); if (byDay.has(k)) byDay.get(k).burned = (byDay.get(k).burned || 0) + e.kcal; }
  d.days = [...byDay.values()].sort((a, b) => (a.date < b.date ? 1 : -1)).map((o) => { for (const [n] of NUTR) o[n] = round2(o[n]); o.burned = round2(o.burned || 0); return o; });
  const months = byKey(tally(d.days, (x) => x.date.slice(0, 7), () => 1));
  d.monthAvg = months.map(([m, n]) => [m, Math.round(d.days.filter((x) => x.date.startsWith(m)).reduce((a, x) => a + x.kcal, 0) / n)]);
  const sum = (k) => d.days.reduce((a, x) => a + x[k], 0);
  const p = sum('protein') * 4, c = sum('carbs') * 4, f = sum('fat') * 9, tot = p + c + f || 1;
  d.macros = [['Protein', Math.round((p / tot) * 100)], ['Carbs', Math.round((c / tot) * 100)], ['Fat', Math.round((f / tot) * 100)]];
  d.avgKcal = d.days.length ? Math.round(sum('kcal') / d.days.length) : 0;
  d.weight.sort((a, b) => a.date - b.date);
  d.weightChart = d.weight.filter((w) => w.weight).map((w) => [ymd(w.date).slice(2), w.weight]);
  d.mealSplit = byKey(tally(d.meals, (m) => m.meal, (m) => m.kcal)).map(([k, v]) => [k, Math.round(v / Math.max(1, d.days.length))]);
  return d;
}
