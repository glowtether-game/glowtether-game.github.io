import { Unzip, UnzipInflate } from './vendor/fflate.js';
import { startApp, barChart, VIEW_CSS } from './vendor/shell.js';
import { el, saveTo, safeName } from './vendor/appkit.js';
import { readOrders, readRefunds, kindOfFile, combine, totals, byPayment, ymKey, fiscalKey, itemRows } from './src/amazon.js';
import { toCsv } from './src/csv.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop your Amazon “Your Orders” zip or the order CSV files here', sub: 'See every order and how much you spent, by year and month. Everything stays on this PC.',
    chooseFile: 'Choose the zip or CSV files', chooseFolder: 'Choose the unzipped folder',
    hint: 'Get it on Amazon: Account › Request Your Data (Privacy Central) › “Your Orders” › Submit request. Amazon emails a download link, often after a few days.',
    tag: 'Works with Amazon.com, .co.uk, .de, .co.jp and others, several accounts or currencies at once, and the old “Order History Reports” CSV.',
    none: 'No orders were found. Choose the “Your Orders” zip (or Retail.OrderHistory….csv) from your Amazon data download.',
    title: '{n} items in {o} orders',
    tSpent: 'Spent', tOrders: 'Orders', tItems: 'Items', tRange: 'From – to', tCancelled: 'Cancelled items are not counted ({n}).',
    years: 'By year', year: 'Year', orders: 'Orders', items: 'Items', spent: 'Spent', refunded: 'Refunded', net: 'Net',
    range: 'Any date range', from: 'From', to: 'To', apply: 'Show', months: 'By month', payment: 'By payment method', pay: 'Payment',
    list: 'Every order item', search: 'Search products or order numbers…', date: 'Date', product: 'Product', amount: 'Amount', more: 'Show more ({n} more)',
    save: 'Save', saveItems: 'Items as a table (CSV for Excel)', saveYear: 'Year report (CSV)', yearStart: 'Year starts in', saved: 'Saved {f}.',
    noRefunds: 'No refund file was found in your download, so refunds are not taken off.', refundsOn: 'Refunds are taken off ({n} refunds).',
    proTitle: 'Ordertally full version', proBody: 'Any date range with totals by month and by payment method, refunds taken off, the item list as a table for Excel, and a year report (tax year or calendar year).',
  },
  ja: {
    drop: 'Amazon の「Your Orders」の zip か注文の CSV をここにドラッグ', sub: 'すべての注文と、年・月ごとに使った金額が分かります。すべてこの PC の中で動きます。',
    chooseFile: 'zip か CSV を選ぶ', chooseFolder: '展開したフォルダーを選ぶ',
    hint: 'Amazon で：アカウントサービス › データのリクエスト（プライバシーセントラル）›「Your Orders（注文）」› リクエストを送信。数日後にダウンロードのリンクがメールで届きます。',
    tag: 'Amazon.co.jp・.com・.co.uk・.de などに対応。複数のアカウントや通貨もまとめて、昔の「注文履歴レポート」の CSV も読めます。',
    none: '注文が見つかりませんでした。Amazon のデータのダウンロードの「Your Orders」の zip（または Retail.OrderHistory….csv）を選んでください。',
    title: '{o} 件の注文・{n} 点',
    tSpent: '使った金額', tOrders: '注文', tItems: '点数', tRange: '期間', tCancelled: 'キャンセルした商品は数えていません（{n} 点）。',
    years: '年ごと', year: '年', orders: '注文', items: '点数', spent: '金額', refunded: '返金', net: '差し引き',
    range: '好きな期間', from: 'から', to: 'まで', apply: '表示', months: '月ごと', payment: '支払い方法ごと', pay: '支払い方法',
    list: 'すべての注文の商品', search: '商品名や注文番号で検索…', date: '日付', product: '商品', amount: '金額', more: 'もっと表示（残り {n} 件）',
    save: '保存', saveItems: '商品の一覧を表で（Excel 用 CSV）', saveYear: '年のまとめ（CSV）', yearStart: '年の始まり', saved: '{f} を保存しました。',
    noRefunds: '返金のファイルが見つからないため、返金は差し引いていません。', refundsOn: '返金を差し引いています（{n} 件）。',
    proTitle: 'Ordertally 完全版', proBody: '好きな期間を選んで月ごと・支払い方法ごとの合計を表示、返金の差し引き、商品の一覧を Excel 用の表で保存、年のまとめ（会計年度・暦年）が使えます。',
  },
};

async function parse(list, busy, t) {
  const texts = [];
  for (const { file, path } of list) {
    if (/\.zip$/i.test(path)) {
      const uz = new Unzip(); uz.register(UnzipInflate); const done = [];
      uz.onfile = (f) => { if (!/\.csv$/i.test(f.name)) return; const parts = []; f.ondata = (e, d, fin) => { if (e) throw e; parts.push(d); if (fin) done.push([f.name, new Blob(parts)]); }; f.start(); };
      const r = file.stream().getReader();
      for (;;) { const { value, done: end } = await r.read(); uz.push(value || new Uint8Array(0), !!end); if (end) break; }
      for (const [n, b] of done) texts.push([n, await b.text()]);
    } else if (/\.csv$/i.test(path)) texts.push([path, await file.text()]);
  }
  const os = [], rs = [];
  for (const [p, tx] of texts) {
    const k = kindOfFile(p, tx.slice(0, 600).split(/\r?\n/)[0]);
    if (k === 'orders' || k === 'oldItems') os.push(readOrders(tx)); else if (k === 'refunds') rs.push(readRefunds(tx));
  }
  const data = combine(os, rs);
  data.hasRefundFile = rs.length > 0;
  return data.items.length ? data : null;
}

function mount(root, data, ctx) {
  const { t, lang } = ctx;
  if (!document.getElementById('vwCss')) document.head.append(el('style', { id: 'vwCss' }, VIEW_CSS));
  const loc = lang === 'ja' ? 'ja-JP' : undefined;
  const fmtC = new Map(); const money = (v, c) => { if (!c) return v.toFixed(2); if (!fmtC.has(c)) { try { fmtC.set(c, new Intl.NumberFormat(loc, { style: 'currency', currency: c })); } catch (e) { fmtC.set(c, { format: (x) => x.toFixed(2) + ' ' + c }); } } return fmtC.get(c).format(v); };
  const fmtD = new Intl.DateTimeFormat(loc, { year: 'numeric', month: 'short', day: 'numeric' });
  const curs = [...new Set(data.items.map((x) => x.currency))];
  const all = totals(data, { key: () => 'all' });
  const dates = data.items.map((x) => x.date);
  const first = new Date(Math.min(...dates)), last = new Date(Math.max(...dates));
  const vw = el('div', { class: 'vw' });
  root.replaceChildren(vw);

  const tiles = el('div', { class: 'tiles' },
    ...all.map((x) => el('div', {}, el('b', {}, money(x.spent, x.currency)), el('span', {}, t('tSpent') + (curs.length > 1 ? ' · ' + x.currency : '')))),
    el('div', {}, el('b', {}, new Set(data.items.map((x) => x.orderId)).size.toLocaleString()), el('span', {}, t('tOrders'))),
    el('div', {}, el('b', {}, data.items.reduce((a, x) => a + x.qty, 0).toLocaleString()), el('span', {}, t('tItems'))),
    el('div', {}, el('b', { style: 'font-size:16px' }, fmtD.format(first) + ' – ' + fmtD.format(last)), el('span', {}, t('tRange'))));

  const yearBox = el('div');
  function drawYears() {
    const full = ctx.isFull();
    const rows = totals(data, { net: full && data.hasRefundFile });
    yearBox.replaceChildren(el('table', { class: 'grid', id: 'yearTable' },
      el('tr', {}, el('th', {}, t('year')), el('th', { class: 'n' }, t('orders')), el('th', { class: 'n' }, t('items')), el('th', { class: 'n' }, t('spent')), full && data.hasRefundFile ? el('th', { class: 'n' }, t('refunded')) : null, full && data.hasRefundFile ? el('th', { class: 'n' }, t('net')) : null),
      ...rows.map((r) => el('tr', {}, el('td', {}, r.period + (curs.length > 1 ? ' · ' + r.currency : '')), el('td', { class: 'n' }, r.orders.toLocaleString()), el('td', { class: 'n' }, r.items.toLocaleString()), el('td', { class: 'n' }, money(r.spent, r.currency)),
        full && data.hasRefundFile ? el('td', { class: 'n' }, money(r.refunded, r.currency)) : null, full && data.hasRefundFile ? el('td', { class: 'n' }, money(r.net, r.currency)) : null))),
      el('p', { class: 'muted' }, t('tCancelled', { n: data.cancelled }) + ' ' + (full ? (data.hasRefundFile ? t('refundsOn', { n: data.refunds.length }) : t('noRefunds')) : '')));
  }

  // full version: any range, months, payment
  const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const fromIn = el('input', { type: 'date', value: `${last.getFullYear()}-01-01` }), toIn = el('input', { type: 'date', value: iso(last) });
  const rangeOut = el('div');
  function drawRange() {
    if (ctx.needFull(drawRange)) return;
    const from = fromIn.value ? new Date(fromIn.value + 'T00:00:00') : null; const to = toIn.value ? new Date(toIn.value + 'T00:00:00') : null; if (to) to.setDate(to.getDate() + 1);
    const ms = totals(data, { key: ymKey, from, to, net: data.hasRefundFile }).sort((a, b) => a.period.localeCompare(b.period));
    const kids = [];
    for (const c of curs) {
      const m = ms.filter((x) => x.currency === c); if (!m.length) continue;
      const sum = m.reduce((a, x) => a + x.net, 0);
      kids.push(el('p', {}, el('b', {}, money(sum, c)), ' ', el('span', { class: 'muted' }, `${t('net')} · ${m.reduce((a, x) => a + x.orders, 0)} ${t('orders')}`)));
      kids.push(barChart(m.map((x) => ({ label: x.period.slice(2), value: Math.max(0, x.net) })), { fmt: (v) => Math.round(v).toLocaleString() }));
    }
    const pay = byPayment(data, { from, to });
    kids.push(el('h2', {}, t('payment')), el('table', { class: 'grid' }, el('tr', {}, el('th', {}, t('pay')), el('th', { class: 'n' }, t('spent'))), ...pay.map((p) => el('tr', {}, el('td', {}, p.payment), el('td', { class: 'n' }, money(p.spent, p.currency))))));
    rangeOut.replaceChildren(...kids);
  }
  const rangeBox = el('div', {}, el('div', { class: 'tools' }, el('label', {}, t('from') + ' ', fromIn), el('label', {}, t('to') + ' ', toIn), el('button', { class: 'btn', id: 'rangeBtn', onclick: drawRange }, t('apply'))), rangeOut);

  // saving
  const startSel = el('select', {}, ...[1, 4, 7, 10].map((m) => el('option', { value: m }, new Intl.DateTimeFormat(loc, { month: 'long' }).format(new Date(2024, m - 1, 1)))));
  async function saveItems() {
    if (ctx.needFull(saveItems)) return;
    const n = await saveTo(null, 'Amazon orders.csv', new Blob(['\ufeff' + toCsv(itemRows(data))], { type: 'text/csv' }), new Set()); ctx.toast(t('saved', { f: n })); ctx.saved();
  }
  async function saveYear() {
    if (ctx.needFull(saveYear)) return;
    const st = +startSel.value;
    const rows = totals(data, { key: (d) => fiscalKey(d, st) + ' | ' + ymKey(d), net: data.hasRefundFile }).sort((a, b) => a.currency.localeCompare(b.currency) || a.period.localeCompare(b.period));
    const out = [['Year', 'Month', 'Currency', 'Orders', 'Items', 'Spent', 'Refunded', 'Net']];
    let curY = null, acc = null;
    const flush = () => { if (acc) out.push([acc.y, 'Total', acc.c, acc.o, acc.i, acc.s.toFixed(2), acc.r.toFixed(2), (acc.s - acc.r).toFixed(2)], []); };
    for (const r of rows) {
      const [y, m] = r.period.split(' | ');
      if (y + r.currency !== curY) { flush(); curY = y + r.currency; acc = { y, c: r.currency, o: 0, i: 0, s: 0, r: 0 }; }
      acc.o += r.orders; acc.i += r.items; acc.s += r.spent; acc.r += r.refunded;
      out.push([y, m, r.currency, r.orders, r.items, r.spent.toFixed(2), r.refunded.toFixed(2), r.net.toFixed(2)]);
    }
    flush();
    const n = await saveTo(null, 'Amazon spending by year.csv', new Blob(['\ufeff' + toCsv(out)], { type: 'text/csv' }), new Set()); ctx.toast(t('saved', { f: n })); ctx.saved();
  }

  // list
  const q = el('input', { type: 'search', placeholder: t('search') });
  const tbody = el('tbody'); let limit = 200;
  function drawList() {
    const s = q.value.trim().toLowerCase();
    const rows = data.items.filter((x) => !s || (x.product + ' ' + x.orderId + ' ' + x.payment).toLowerCase().includes(s));
    tbody.replaceChildren(...rows.slice(0, limit).map((x) => el('tr', {}, el('td', { class: 'n' }, fmtD.format(x.date)), el('td', {}, x.product || '—', x.qty > 1 ? el('span', { class: 'muted' }, ' ×' + x.qty) : null, el('div', { class: 'muted' }, x.orderId + (x.category ? ' · ' + x.category : ''))), el('td', { class: 'n' }, money(x.amount, x.currency)), el('td', {}, x.payment))));
    if (rows.length > limit) tbody.append(el('tr', {}, el('td', { colspan: 4 }, el('button', { class: 'btn', onclick: () => { limit += 500; drawList(); } }, t('more', { n: rows.length - limit })))));
    listInfo.textContent = rows.length.toLocaleString();
  }
  const listInfo = el('span', { class: 'muted' });
  q.oninput = () => { limit = 200; drawList(); };

  const b1 = el('span'), b2 = el('span'), b3 = el('span');
  function refresh() { b1.replaceChildren(ctx.badge() || ''); b2.replaceChildren(ctx.badge() || ''); b3.replaceChildren(ctx.badge() || ''); drawYears(); }
  vw.append(tiles, el('h2', {}, t('years')), yearBox,
    el('h2', {}, t('range'), ' ', b1), rangeBox,
    el('h2', {}, t('save'), ' ', b2), el('div', { class: 'tools' }, el('button', { class: 'btn', id: 'saveItems', onclick: saveItems }, t('saveItems')), el('button', { class: 'btn', id: 'saveYear', onclick: saveYear }, t('saveYear')), el('label', { class: 'muted' }, t('yearStart') + ' ', startSel), b3),
    el('h2', {}, t('list'), ' ', listInfo), el('div', { class: 'tools' }, q), el('div', { class: 'scroller' }, el('table', { class: 'grid', id: 'itemTable' }, el('thead', {}, el('tr', {}, el('th', { class: 'n' }, t('date')), el('th', {}, t('product')), el('th', { class: 'n' }, t('amount')), el('th', {}, t('pay')))), tbody)));
  refresh(); drawList();
  if (ctx.isFull()) drawRange();
  return { refresh };
}

startApp({ key: 'ordertally', name: 'Ordertally', sku: 'ordertally_full', storeId: '', version: VERSION, live: false, T, parse, mount,
  title: (d, t) => t('title', { n: d.items.reduce((a, x) => a + x.qty, 0).toLocaleString(), o: new Set(d.items.map((x) => x.orderId)).size.toLocaleString() }) });
