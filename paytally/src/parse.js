// PayPal "Activity download" CSV (all transactions) -> money in and out by month and currency, fees, people and shops, types.
import { textOf, csvObjects, pick, money, round2, tally, byKey, byCount, parseDate } from '../vendor/util.js';

/** PayPal writes the date in the account's country style: 01/31/2024, 31/01/2024, 31.01.2024 or 2024/01/31. */
export function dateReader(samples) {
  const dayFirst = samples.some((s) => { const m = String(s).match(/^(\d{1,2})[/.-](\d{1,2})[/.-]\d{4}/); return m && +m[1] > 12; }) || samples.some((s) => /^\d{1,2}\.\d{1,2}\.\d{4}/.test(s));
  return (s, time) => { const m = String(s).match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/); let d; if (m) { const [a, b] = dayFirst ? [+m[2], +m[1]] : [+m[1], +m[2]]; d = new Date(+m[3], a - 1, b); } else d = parseDate(s); if (d && time) { const t = String(time).split(':'); d.setHours(+t[0] || 0, +t[1] || 0, +t[2] || 0); } return d; };
}
const TRANSFER = /bank deposit|transfer|withdrawal|general currency conversion|currency conversion|hold|reversal of general account hold|authorization|銀行|振替|引き出し|通貨換算|保留/i;
export function readActivity(text) {
  const { rows } = csvObjects(text, ['Gross', '総額', 'Brutto', 'Bruto', 'Brut']);
  const dr = dateReader(rows.slice(0, 200).map((r) => pick(r, 'Date', '日付', 'Datum', 'Fecha', 'Data')));
  return rows.map((r) => {
    const type = pick(r, 'Type', 'Description', 'タイプ', 'Typ', 'Tipo');
    return { date: dr(pick(r, 'Date', '日付', 'Datum', 'Fecha', 'Data'), pick(r, 'Time', '時刻', 'Uhrzeit', 'Hora')), name: pick(r, 'Name', '名前', 'Nombre', 'Nome', 'Nom'), type, status: pick(r, 'Status', 'ステータス', 'Estado', 'Statut'),
      cur: pick(r, 'Currency', '通貨', 'Währung', 'Moneda', 'Moeda', 'Devise'), gross: money(pick(r, 'Gross', '総額', 'Brutto', 'Bruto', 'Brut')), fee: money(pick(r, 'Fee', '手数料', 'Gebühr', 'Comisión', 'Tarifa', 'Frais')), net: money(pick(r, 'Net', '正味', 'Netto', 'Neto', 'Líquido')),
      email: pick(r, 'From Email Address', 'To Email Address'), item: pick(r, 'Item Title', '商品名'), id: pick(r, 'Transaction ID', '取引ID', 'Transaktionscode'), ref: pick(r, 'Reference Txn ID'), impact: pick(r, 'Balance Impact'),
      transfer: TRANSFER.test(type) };
  }).filter((x) => x.date && !isNaN(x.date));
}
export function report(txs, { from, to } = {}) {
  const ok = txs.filter((x) => (!x.status || /complet|完了|abgeschlossen|completad|conclu|termin/i.test(x.status)) && !x.transfer && (!from || x.date >= from) && (!to || x.date <= to));
  const curs = [...new Set(ok.map((x) => x.cur))];
  const per = curs.map((c) => { const xs = ok.filter((x) => x.cur === c); return { cur: c, in: round2(xs.filter((x) => x.gross > 0).reduce((a, x) => a + x.gross, 0)), out: round2(xs.filter((x) => x.gross < 0).reduce((a, x) => a - x.gross, 0)), fees: round2(xs.reduce((a, x) => a - x.fee, 0)), n: xs.length }; }).sort((a, b) => b.n - a.n);
  return { ok, per };
}
export async function parse(list) {
  const txs = []; for (const { file, path } of list) if (/\.csv$/i.test(path)) txs.push(...readActivity(await textOf(file)));
  if (!txs.length) return null;
  const seen = new Set(); const uniq = txs.filter((x) => { if (!x.id) return true; const k = x.id + '|' + x.cur + '|' + x.gross; if (seen.has(k)) return false; seen.add(k); return true; });
  uniq.sort((a, b) => b.date - a.date);
  const r = report(uniq); const main = r.per[0]?.cur;
  const mm = (x) => `${x.date.getFullYear()}-${String(x.date.getMonth() + 1).padStart(2, '0')}`;
  return { txs: uniq, ...r, main,
    outMonth: byKey(tally(r.ok.filter((x) => x.cur === main && x.gross < 0), mm, (x) => -x.gross)).map(([k, v]) => [k, round2(v)]),
    inMonth: byKey(tally(r.ok.filter((x) => x.cur === main && x.gross > 0), mm, (x) => x.gross)).map(([k, v]) => [k, round2(v)]),
    paid: byCount(tally(r.ok.filter((x) => x.cur === main && x.gross < 0), (x) => x.name, (x) => -x.gross)).slice(0, 15).map(([k, v]) => [k, round2(v)]),
    received: byCount(tally(r.ok.filter((x) => x.cur === main && x.gross > 0), (x) => x.name, (x) => x.gross)).slice(0, 15).map(([k, v]) => [k, round2(v)]),
    types: byCount(tally(r.ok, (x) => x.type)).slice(0, 12) };
}
