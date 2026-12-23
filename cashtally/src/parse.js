// Venmo account statements (CSV from venmo.com › Statements) and Cash App activity (CSV from cash.app › Activity › Export):
// one list of payments with who, what for, fees and totals by month and by person.
import { textOf, csvObjects, expand, base, tally, byCount, byKey, round2, money, parseDate } from '../vendor/util.js';

/** "+ $1,234.50" / "- $10.00" / "-$10" / "$10" -> number */
export const amt = (s) => { const t = String(s ?? '').replace(/[\s,$]/g, ''); if (!t) return 0; const v = parseFloat(t.replace(/^[+]/, '')); return isNaN(v) ? 0 : v; };
export function readVenmo(text) {
  const { rows } = csvObjects(text, ['Datetime', 'ID']); const me = (text.match(/\(@([^)]+)\)/) || [, ''])[1];
  return rows.filter((r) => r.ID && r.Datetime).map((r) => ({ src: 'Venmo', id: r.ID, time: parseDate(r.Datetime), type: r.Type || '', status: r.Status || '', note: r.Note || '', from: r.From || '', to: r.To || '', amount: amt(r['Amount (total)']), fee: Math.abs(amt(r['Amount (fee)'])), currency: 'USD', funding: r['Funding Source'] || r.Destination || '', who: amt(r['Amount (total)']) < 0 ? r.To || r.Destination || '' : r.From || '' , me }));
}
export function readCash(text) {
  const { rows } = csvObjects(text, ['Transaction ID']);
  return rows.filter((r) => r['Transaction ID']).map((r) => ({ src: 'Cash App', id: r['Transaction ID'], time: parseDate(String(r.Date).replace(/ (EST|EDT|CST|CDT|MST|MDT|PST|PDT|UTC)$/, '')), type: r['Transaction Type'] || '', status: r.Status || '', note: r.Notes || '', from: '', to: '', amount: amt(r['Net Amount'] || r.Amount), fee: Math.abs(amt(r.Fee)), currency: r.Currency || 'USD', funding: r.Account || '', who: r['Name of sender/receiver'] || '', asset: r['Asset Type'] || '' }));
}
export async function parse(list) {
  const files = await expand(list, (p) => /\.csv$/i.test(p));
  let tx = [];
  for (const { file } of files) { const t = await textOf(file); if (/Amount \(total\)/.test(t)) tx.push(...readVenmo(t)); else if (/Transaction ID/.test(t) && /Net Amount|Name of sender\/receiver/.test(t)) tx.push(...readCash(t)); }
  if (!tx.length) return null;
  const seen = new Set(); tx = tx.filter((x) => (seen.has(x.src + x.id) ? false : seen.add(x.src + x.id)));
  tx.sort((a, b) => (b.time || 0) - (a.time || 0));
  const done = tx.filter((x) => /complete|issued|paid|^$/i.test(x.status) && x.amount !== 0);
  const months = {}; for (const x of done) { if (!x.time) continue; const k = x.time.toISOString().slice(0, 7); const m = (months[k] ||= { month: k, in: 0, out: 0, fees: 0, n: 0 }); if (x.amount > 0) m.in = round2(m.in + x.amount); else m.out = round2(m.out - x.amount); m.fees = round2(m.fees + x.fee); m.n++; }
  const people = {}; for (const x of done) { if (!x.who) continue; const p = (people[x.who] ||= { who: x.who, in: 0, out: 0, n: 0 }); if (x.amount > 0) p.in = round2(p.in + x.amount); else p.out = round2(p.out - x.amount); p.n++; }
  const years = {}; for (const x of done) { if (!x.time) continue; const y = String(x.time.getFullYear()); const r = (years[y] ||= { year: y, in: 0, out: 0, fees: 0, n: 0 }); if (x.amount > 0) r.in = round2(r.in + x.amount); else r.out = round2(r.out - x.amount); r.fees = round2(r.fees + x.fee); r.n++; }
  return { tx, done, sources: byCount(tally(tx, (x) => x.src)), months: Object.values(months).sort((a, b) => (a.month < b.month ? 1 : -1)), people: Object.values(people).sort((a, b) => b.in + b.out - (a.in + a.out)), years: Object.values(years).sort((a, b) => (a.year < b.year ? 1 : -1)), types: byCount(tally(tx, (x) => x.type)), totalIn: round2(done.filter((x) => x.amount > 0).reduce((a, x) => a + x.amount, 0)), totalOut: round2(-done.filter((x) => x.amount < 0).reduce((a, x) => a + x.amount, 0)), fees: round2(done.reduce((a, x) => a + x.fee, 0)) };
}
