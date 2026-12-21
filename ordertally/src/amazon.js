// Reads the Amazon "Request Your Data" order files (Your Orders › Retail.OrderHistory.*.csv and the returns/refunds CSV),
// and the older "Order History Reports" items CSV. Column names are matched loosely because they differ by country and year.
import { csvObjects } from './csv.js';

const norm = (s) => String(s).toLowerCase().replace(/[^a-z0-9]/g, '');
/** Finds the value of the first column whose normalized name is in names. */
function pick(row, names) {
  for (const k of Object.keys(row)) if (names.includes(norm(k))) { const v = row[k]; if (v !== undefined && v !== '') return v; }
  return '';
}

/** "1,234.56" "$12.00" "1.234,56" "¥1,980" "Not Available" -> number or NaN */
export function money(v) {
  let s = String(v ?? '').trim();
  if (!s || /not ?available|n\/a/i.test(s)) return NaN;
  const neg = /^\(.*\)$/.test(s) || /^-/.test(s.replace(/^[^\d-]+/, ''));
  s = s.replace(/[^\d.,]/g, '');
  if (!s) return NaN;
  const lastDot = s.lastIndexOf('.'), lastComma = s.lastIndexOf(',');
  if (lastComma > lastDot) {
    // "1.234,56" or "12,34" (decimal comma) vs "1,980" (thousands)
    const dec = s.length - lastComma - 1;
    s = dec === 3 && lastDot < 0 ? s.replace(/,/g, '') : s.replace(/\./g, '').replace(',', '.');
  } else s = s.replace(/,/g, '');
  const n = parseFloat(s);
  return isNaN(n) ? NaN : neg ? -n : n;
}

/** ISO, "05/14/2023", "2023/05/14", "14.05.2023" -> Date (local day for date-only values) */
export function when(v) {
  const s = String(v ?? '').trim();
  if (!s || /not ?available/i.test(s)) return null;
  let m;
  if ((m = s.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?\s*(Z|[+-]\d{2}:?\d{2}|UTC)?)?$/i))) {
    if (m[4] && m[7]) { const d = new Date(s.replace(' ', 'T').replace(/UTC$/i, 'Z')); return isNaN(d) ? null : d; }
    return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  }
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/))) return new Date(+m[3] < 100 ? 2000 + +m[3] : +m[3], +m[1] - 1, +m[2]);
  if ((m = s.match(/^(\d{1,2})\.(\d{1,2})\.(\d{4})$/))) return new Date(+m[3], +m[2] - 1, +m[1]);
  const d = new Date(s); return isNaN(d) ? null : d;
}

export function kindOfFile(path, headerLine) {
  const b = path.split('/').pop();
  const h = norm(headerLine || '');
  if (/OrderHistory/i.test(b) || (h.includes('orderid') && h.includes('totalowed'))) return 'orders';
  if (/(CustomerReturns|OrdersReturned|Refund)/i.test(b) || (h.includes('orderid') && h.includes('refund'))) return 'refunds';
  if (h.includes('orderid') && h.includes('itemtotal')) return 'oldItems';
  return null;
}

const CANCEL = /cancel/i;

/** Order item rows -> [{ orderId, date, currency, amount, product, qty, payment, status, site, category, cancelled }] */
export function readOrders(text, defaultCurrency = '') {
  return csvObjects(text).map((r) => {
    const status = pick(r, ['orderstatus', 'status']);
    const amount = money(pick(r, ['totalowed', 'itemtotal', 'total']));
    const unit = money(pick(r, ['unitprice', 'purchasepriceperunit']));
    const qty = parseInt(pick(r, ['quantity', 'originalquantity']) || '1', 10) || 1;
    return {
      orderId: pick(r, ['orderid']), date: when(pick(r, ['orderdate'])), currency: (pick(r, ['currency', 'buyercurrency', 'currencycode']) || defaultCurrency).toUpperCase(),
      amount: isNaN(amount) ? (isNaN(unit) ? 0 : unit * qty) : amount, product: pick(r, ['productname', 'title']), qty, asin: pick(r, ['asin', 'asinisbn']),
      payment: pick(r, ['paymentinstrumenttype', 'paymentinstrument', 'paymentinstrumenttypes']), status, site: pick(r, ['website']), category: pick(r, ['category']),
      cancelled: CANCEL.test(status),
    };
  }).filter((x) => x.orderId && x.date);
}

/** Refund rows -> [{ orderId, date, currency, amount }] (only completed/positive refunds) */
export function readRefunds(text) {
  return csvObjects(text).map((r) => ({
    orderId: pick(r, ['orderid']), date: when(pick(r, ['refundcompletiondate', 'refunddate', 'creationdate', 'returndate', 'date'])),
    currency: pick(r, ['currency', 'currencycode']).toUpperCase(), amount: Math.abs(money(pick(r, ['amountrefunded', 'refundamount', 'amount', 'refund']))),
    status: pick(r, ['status']),
  })).filter((x) => x.orderId && x.amount > 0 && !/fail|cancel|pending/i.test(x.status));
}

/** Combine: drops cancelled items, attaches refunds to the currency of their order, removes duplicate rows (same file given twice). */
export function combine(orderSets, refundSets) {
  const seen = new Set(), items = [];
  for (const set of orderSets) for (const x of set) { const k = [x.orderId, x.asin, x.product, x.amount, x.qty, +x.date].join('|'); if (seen.has(k)) continue; seen.add(k); items.push(x); }
  const live = items.filter((x) => !x.cancelled);
  const curOf = new Map(live.map((x) => [x.orderId, x.currency]));
  const rs = new Set(), refunds = [];
  for (const set of refundSets) for (const r of set) { const k = [r.orderId, r.amount, +r.date].join('|'); if (rs.has(k)) continue; rs.add(k); refunds.push({ ...r, currency: r.currency || curOf.get(r.orderId) || '', date: r.date || live.find((x) => x.orderId === r.orderId)?.date || null }); }
  live.sort((a, b) => b.date - a.date);
  return { items: live, cancelled: items.length - live.length, refunds };
}

const r2 = (n) => Math.round(n * 100) / 100;

/** Totals per currency and period. key(date) -> 'YYYY' or 'YYYY-MM'. Range filter [from, to) optional. */
export function totals(data, { key = (d) => String(d.getFullYear()), from = null, to = null, net = false } = {}) {
  const inR = (d) => d && (!from || d >= from) && (!to || d < to);
  const m = new Map();
  const get = (cur, k) => { const id = cur + '|' + k; if (!m.has(id)) m.set(id, { currency: cur, period: k, orders: new Set(), items: 0, spent: 0, refunded: 0 }); return m.get(id); };
  for (const x of data.items) if (inR(x.date)) { const g = get(x.currency, key(x.date)); g.orders.add(x.orderId); g.items += x.qty; g.spent += x.amount; }
  if (net) for (const r of data.refunds) if (inR(r.date)) get(r.currency, key(r.date)).refunded += r.amount;
  return [...m.values()].map((g) => ({ currency: g.currency, period: g.period, orders: g.orders.size, items: g.items, spent: r2(g.spent), refunded: r2(g.refunded), net: r2(g.spent - g.refunded) }))
    .sort((a, b) => (a.currency < b.currency ? -1 : a.currency > b.currency ? 1 : b.period.localeCompare(a.period)));
}

export function byPayment(data, { from = null, to = null } = {}) {
  const m = new Map();
  for (const x of data.items) { if ((from && x.date < from) || (to && x.date >= to)) continue; const k = x.currency + '|' + (x.payment || '—'); m.set(k, r2((m.get(k) || 0) + x.amount)); }
  return [...m].map(([k, v]) => ({ currency: k.split('|')[0], payment: k.split('|').slice(1).join('|'), spent: v })).sort((a, b) => b.spent - a.spent);
}

const pad = (n) => String(n).padStart(2, '0');
export const ymKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
/** Tax/fiscal year label for a date when the year starts in month `start` (1 = January). */
export function fiscalKey(d, start = 1) { if (start === 1) return String(d.getFullYear()); const y = d.getMonth() + 1 >= start ? d.getFullYear() : d.getFullYear() - 1; return `${y}/${String(y + 1).slice(2)}`; }

/** Rows for the CSV export of items. */
export function itemRows(data, { from = null, to = null } = {}) {
  const refundBy = new Map(); for (const r of data.refunds) refundBy.set(r.orderId, r2((refundBy.get(r.orderId) || 0) + r.amount));
  const done = new Set();
  return [['Order date', 'Order ID', 'Product', 'Quantity', 'Amount', 'Currency', 'Payment', 'Refunded (order)', 'Status', 'Website'],
    ...data.items.filter((x) => (!from || x.date >= from) && (!to || x.date < to)).map((x) => {
      const ref = done.has(x.orderId) ? '' : refundBy.get(x.orderId) || ''; done.add(x.orderId);
      return [`${x.date.getFullYear()}-${pad(x.date.getMonth() + 1)}-${pad(x.date.getDate())}`, x.orderId, x.product, x.qty, x.amount.toFixed(2), x.currency, x.payment, ref, x.status, x.site];
    })];
}
