// Etsy shop CSV downloads (Shop Manager › Settings › Options › Download Data): sold orders, sold order items and monthly statements.
import { textOf, csvObjects, pick, money, parseDate, round2, tally, byKey, byCount, expand } from '../vendor/util.js';

export function readFile(text) {
  const { head, rows } = csvObjects(text);
  const h = head.map((x) => x.toLowerCase());
  if (h.includes('item name') && h.includes('quantity')) return { kind: 'items', rows: rows.map((r) => ({ date: parseDate(pick(r, 'Sale Date')), item: pick(r, 'Item Name'), qty: +pick(r, 'Quantity') || 0, price: money(pick(r, 'Price')), total: money(pick(r, 'Item Total')), cur: pick(r, 'Currency'), country: pick(r, 'Ship Country'), order: pick(r, 'Order ID'), listing: pick(r, 'Listing ID'), sku: pick(r, 'SKU'), variations: pick(r, 'Variations') })) };
  if (h.includes('order id') && h.includes('order net')) return { kind: 'orders', rows: rows.map((r) => ({ date: parseDate(pick(r, 'Sale Date')), order: pick(r, 'Order ID'), buyer: pick(r, 'Full Name', 'Buyer'), items: +pick(r, 'Number of Items') || 0, cur: pick(r, 'Currency'), value: money(pick(r, 'Order Value')), discount: money(pick(r, 'Discount Amount')), shipping: money(pick(r, 'Shipping')), tax: money(pick(r, 'Sales Tax')), total: money(pick(r, 'Order Total')), fees: money(pick(r, 'Card Processing Fees')), net: money(pick(r, 'Adjusted Net Order Amount', 'Order Net')), country: pick(r, 'Ship Country'), status: pick(r, 'Status') })) };
  if (h.includes('type') && h.includes('net') && (h.includes('fees & taxes') || h.includes('info'))) return { kind: 'statement', rows: rows.map((r) => ({ date: parseDate(pick(r, 'Date')), type: pick(r, 'Type'), title: pick(r, 'Title'), info: pick(r, 'Info'), cur: pick(r, 'Currency'), amount: /^-+$/.test(pick(r, 'Amount')) ? 0 : money(pick(r, 'Amount')), fees: /^-+$/.test(pick(r, 'Fees & Taxes')) ? 0 : money(pick(r, 'Fees & Taxes')), net: money(pick(r, 'Net')) })) };
  return null;
}
/** Etsy fees and costs from statement lines: fee/marketing/shipping-label lines, plus the processing fees taken from sale lines */
export const etsyFees = (st) => st.reduce((a, x) => a + (/^(deposit|refund|payment)$/i.test(x.type) ? 0 : /^sale$/i.test(x.type) ? -x.fees : -x.net), 0);
export async function parse(list) {
  const files = await expand(list, (p) => /\.csv$/i.test(p));
  const d = { orders: [], items: [], statement: [] };
  for (const { file } of files) { const r = readFile(await textOf(file)); if (r) d[r.kind === 'items' ? 'items' : r.kind === 'orders' ? 'orders' : 'statement'].push(...r.rows.filter((x) => x.date && !isNaN(x.date))); }
  if (!d.orders.length && !d.items.length && !d.statement.length) return null;
  const dedupe = (a, k) => { const s = new Set(); return a.filter((x) => { const v = k(x); if (s.has(v)) return false; s.add(v); return true; }); };
  d.orders = dedupe(d.orders, (x) => x.order); d.items = dedupe(d.items, (x) => x.order + '|' + x.item + '|' + x.variations + '|' + x.qty); d.statement = dedupe(d.statement, (x) => +x.date + x.type + x.title + x.info + x.net);
  const ym = (x) => `${x.date.getFullYear()}-${String(x.date.getMonth() + 1).padStart(2, '0')}`;
  const cur = (d.orders[0] || d.items[0] || d.statement[0]).cur;
  d.cur = cur;
  d.salesMonth = byKey(tally(d.orders.length ? d.orders : d.items, ym, (x) => (d.orders.length ? x.value : x.total))).map(([k, v]) => [k, round2(v)]);
  d.topItems = byCount(tally(d.items, (x) => x.item, (x) => x.qty)).slice(0, 15);
  d.itemRevenue = byCount(tally(d.items, (x) => x.item, (x) => x.total)).slice(0, 15).map(([k, v]) => [k, round2(v)]);
  d.countries = byCount(tally(d.orders.length ? d.orders : d.items, (x) => x.country)).slice(0, 12);
  d.feeTypes = byCount(tally(d.statement.filter((x) => x.type && !/^(deposit|payment)$/i.test(x.type)), (x) => (/^sale$/i.test(x.type) ? 'Payment processing (on sales)' : x.type + (x.title && /fee/i.test(x.type) ? ': ' + x.title.replace(/[:\s]*#?\d+.*$/, '').replace(/:.*$/, '') : '')), (x) => (/^sale$/i.test(x.type) ? -x.fees : -x.net))).map(([k, v]) => [k, round2(v)]).filter(([, v]) => v > 0).slice(0, 15);
  d.totals = { sales: round2(d.orders.reduce((a, x) => a + x.value, 0) || d.items.reduce((a, x) => a + x.total, 0)), orders: d.orders.length || new Set(d.items.map((x) => x.order)).size, itemsSold: d.items.reduce((a, x) => a + x.qty, 0) || d.orders.reduce((a, x) => a + x.items, 0), net: round2(d.statement.reduce((a, x) => a + (/deposit/i.test(x.type) ? 0 : x.net), 0)), fees: round2(etsyFees(d.statement)) };
  return d;
}
/** Year report: sales, discounts, shipping, tax collected, card fees, Etsy fees (statement) and net per year */
export function yearReport(d) {
  const ys = [...new Set([...d.orders, ...d.statement].map((x) => x.date.getFullYear()))].sort();
  const rows = [['year', 'orders', 'sales', 'discounts', 'shipping charged', 'sales tax collected', 'card processing fees (orders)', 'Etsy fees and costs (statements)', 'net from statements']];
  for (const y of ys) { const o = d.orders.filter((x) => x.date.getFullYear() === y); const s = d.statement.filter((x) => x.date.getFullYear() === y); rows.push([y, o.length, round2(o.reduce((a, x) => a + x.value, 0)), round2(o.reduce((a, x) => a + x.discount, 0)), round2(o.reduce((a, x) => a + x.shipping, 0)), round2(o.reduce((a, x) => a + x.tax, 0)), round2(o.reduce((a, x) => a + x.fees, 0)), round2(etsyFees(s)), round2(s.filter((x) => !/deposit/i.test(x.type)).reduce((a, x) => a + x.net, 0))]); }
  return rows;
}
