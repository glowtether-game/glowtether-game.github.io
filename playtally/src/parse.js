// Google Takeout "Google Play Store": Purchase History.json (and Order History.json) -> what you spent on apps, games and in-app items.
import { textOf, parseDate, money, round2, tally, byKey, byCount, expand } from '../vendor/util.js';

const SYM = [['US$', 'USD'], ['CA$', 'CAD'], ['A$', 'AUD'], ['NZ$', 'NZD'], ['HK$', 'HKD'], ['R$', 'BRL'], ['MX$', 'MXN'], ['JP¥', 'JPY'], ['￥', 'JPY'], ['¥', 'JPY'], ['€', 'EUR'], ['£', 'GBP'], ['₩', 'KRW'], ['₹', 'INR'], ['CHF', 'CHF'], ['zł', 'PLN'], ['kr', 'SEK'], ['$', 'USD']];
const COUNTRY_CUR = { CA: 'CAD', AU: 'AUD', NZ: 'NZD', MX: 'MXN', BR: 'BRL', HK: 'HKD', SG: 'SGD', TW: 'TWD', CN: 'CNY', DK: 'DKK', NO: 'NOK' };
export function priceOf(s, country) {
  const str = String(s || '').trim(); if (!str) return null;
  const iso = str.match(/\b([A-Z]{3})\b/); let cur = iso ? iso[1] : (SYM.find(([sy]) => str.includes(sy)) || [null, ''])[1];
  if (cur === 'USD' && COUNTRY_CUR[country] && !str.includes('US$')) cur = COUNTRY_CUR[country];
  return { value: money(str), cur };
}
/** In-app items are written "Item (App name)" */
export function appOf(title, type) { if (/in.?app|アプリ内|subscription|定期購入/i.test(type)) { const m = String(title).match(/\(([^()]+)\)\s*$/); if (m) return m[1].trim(); } return String(title).trim(); }
export function fromPurchases(arr) {
  return arr.map((o) => o.purchaseHistory || o).filter((p) => p && p.purchaseTime).map((p) => {
    const pr = priceOf(p.invoicePrice, p.userCountry) || { value: 0, cur: '' }; const title = p.doc?.title || ''; const type = p.doc?.documentType || '';
    return { date: parseDate(p.purchaseTime), title, type, app: appOf(title, type), price: pr.value, cur: pr.cur, method: p.paymentMethodTitle || '', country: p.userCountry || '' };
  });
}
export function fromOrders(arr) {
  return arr.map((o) => o.orderHistory || o).filter((o) => o && o.creationTime).flatMap((o) => (o.lineItem || [{}]).map((li, i) => {
    const pr = priceOf(i === 0 ? o.totalPrice : '', o.billingCountry) || { value: 0, cur: '' }; const title = li.doc?.title || ''; const type = li.doc?.documentType || '';
    return { date: parseDate(o.creationTime), title, type, app: appOf(title, type), price: pr.value, cur: pr.cur, method: o.paymentMethods?.[0]?.description || o.billingInstrument?.displayName || '', country: o.billingCountry || '', order: o.orderId || '' };
  }));
}
export async function parse(list) {
  const files = await expand(list, (p) => /(purchase|order)[ _]?history\.json$/i.test(p));
  let buys = [], orders = [];
  for (const { path, file } of files) { let j; try { j = JSON.parse(await textOf(file)); } catch (e) { continue; } if (!Array.isArray(j)) continue; if (/purchase/i.test(path)) buys.push(...fromPurchases(j)); else orders.push(...fromOrders(j)); }
  let rows = buys.length ? buys : orders; rows = rows.filter((r) => r.date && !isNaN(r.date)).sort((a, b) => b.date - a.date);
  if (!rows.length) return null;
  const paid = rows.filter((r) => r.price > 0);
  const curs = byCount(tally(paid, (r) => r.cur, (r) => 1)); const main = curs[0]?.[0] || '';
  const mine = paid.filter((r) => r.cur === main);
  return { rows, paid, main, total: round2(mine.reduce((a, r) => a + r.price, 0)), curs: curs.map(([c]) => [c, round2(paid.filter((r) => r.cur === c).reduce((a, r) => a + r.price, 0))]),
    perYear: byKey(tally(mine, (r) => String(r.date.getFullYear()), (r) => r.price)).map(([k, v]) => [k, round2(v)]),
    apps: byCount(tally(mine, (r) => r.app, (r) => r.price)).slice(0, 20).map(([k, v]) => [k, round2(v)]),
    types: byCount(tally(mine, (r) => r.type, (r) => r.price)).map(([k, v]) => [k, round2(v)]), methods: byCount(tally(mine, (r) => r.method, (r) => r.price)).map(([k, v]) => [k, round2(v)]),
    free: rows.filter((r) => !r.price).length };
}
