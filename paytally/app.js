import { startApp, fmtMoney } from './vendor/engine.js';
import { parse, report } from './src/parse.js';
import { toCsv, ymd, round2 } from './vendor/util.js';
const T = {
  en: { drop: 'Drop your PayPal activity download (.csv) here', sub: 'See money in and out by month, fees, the people and shops you paid, for any year – and save a clean table for your taxes.', hint: 'paypal.com › Activity › Statements › Activity download › “All transactions”, CSV. Several files are joined and repeats removed.', tag: 'Transfers to and from your bank, currency conversions and holds are kept in the table but left out of the totals.', received: 'Received', paid: 'Paid', fees: 'Fees', txs: 'Transactions', inMonth: 'Received by month ({c})', outMonth: 'Paid by month ({c})', topPaid: 'Paid most to ({c})', topRec: 'Received most from ({c})', types: 'Kinds of transactions', all: 'Transactions', cDate: 'Date', cName: 'Name', cType: 'Type', cStatus: 'Status', cCur: 'Currency', cGross: 'Gross', cFee: 'Fee', cNet: 'Net', cItem: 'Item', cId: 'Transaction ID', cTotal: 'In totals', yes: 'yes', no: 'no (transfer, hold or not completed)', yearRep: 'Year summary for taxes (.csv)', yearRepSub: 'Totals per year and currency: received, paid, fees',
    freeNote: 'Free version: every chart and transaction, saving up to 100 transactions at a time. The full version saves everything, the Excel workbook and a year summary for taxes.',
    proTitle: 'Paytally full version', proBody: 'Save every transaction as CSV or an Excel workbook and a year-by-year summary of money received, paid and fees for your tax return.' },
  ja: { drop: 'PayPal の取引履歴のダウンロード（.csv）をここにドラッグ', sub: '月ごとの入金と支払い、手数料、支払った相手やお店を年ごとに見て、確定申告用のきれいな表を保存できます。', hint: 'paypal.com › アクティビティ › 明細書 › アクティビティのダウンロード ›「すべての取引」、CSV。複数のファイルはまとめて重複を除きます。', tag: '銀行との入出金・通貨換算・保留は表には残しますが、合計には入れません。', received: '受け取り', paid: '支払い', fees: '手数料', txs: '取引', inMonth: '月ごとの受け取り（{c}）', outMonth: '月ごとの支払い（{c}）', topPaid: '支払いの多い相手（{c}）', topRec: '受け取りの多い相手（{c}）', types: '取引の種類', all: '取引', cDate: '日付', cName: '名前', cType: '種類', cStatus: '状態', cCur: '通貨', cGross: '総額', cFee: '手数料', cNet: '正味', cItem: '商品', cId: '取引 ID', cTotal: '合計に含む', yes: 'はい', no: 'いいえ（振替・保留・未完了）', yearRep: '確定申告用の年ごとのまとめ（.csv）', yearRepSub: '年・通貨ごとの受け取り・支払い・手数料',
    freeNote: '無料版では、すべてのグラフと取引を見られ、一度に 100 件まで保存できます。完全版では、すべての保存、Excel のブック、確定申告用の年ごとのまとめが使えます。',
    proTitle: 'Paytally 完全版', proBody: 'すべての取引を CSV や Excel のブックで、受け取り・支払い・手数料の年ごとのまとめを確定申告用に保存できます。' },
};
startApp({ key: 'paytally', name: 'Paytally', version: '1.0.0', storeId: '9N304NM2M4WS', live: false, T, free: { rows: 100 },
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null; const c = d.main; const m = (v) => fmtMoney(v, c);
    const okSet = new Set(d.ok);
    const yearCsv = () => { const ys = [...new Set(d.ok.map((x) => x.date.getFullYear()))].sort(); const rows = [['year', 'currency', 'received', 'paid', 'fees', 'transactions']]; for (const y of ys) for (const p of report(d.txs, { from: new Date(y, 0, 1), to: new Date(y, 11, 31, 23, 59, 59) }).per) rows.push([y, p.cur, p.in, p.out, p.fees, p.n]); return toCsv(rows); };
    return { title: `${d.txs.length} ${t('txs').toLowerCase()}`, sections: [
      { kind: 'overview', title: t('overview'), tiles: d.per.flatMap((p) => [[`${t('received')} (${p.cur})`, round2(p.in)], [`${t('paid')} (${p.cur})`, round2(p.out)], [`${t('fees')} (${p.cur})`, round2(p.fees)]]).slice(0, 6).concat([[t('txs'), d.txs.length]]),
        charts: [{ title: t('outMonth', { c }), data: d.outMonth.map(([k, v]) => [k.slice(2), v]), fmt: m }, { title: t('inMonth', { c }), data: d.inMonth.map(([k, v]) => [k.slice(2), v]), fmt: m }],
        lists: [{ title: t('topPaid', { c }), rows: d.paid, fmt: m }, { title: t('topRec', { c }), rows: d.received, fmt: m }, { title: t('types'), rows: d.types }],
        actions: [[t('yearRep'), t('yearRepSub'), (cx) => cx.save(`PayPal year summary ${ymd(new Date())}.csv`, yearCsv()), true]] },
      { kind: 'table', title: t('all'), cols: [{ k: 'date', label: t('cDate') }, { k: 'name', label: t('cName') }, { k: 'type', label: t('cType') }, { k: 'status', label: t('cStatus') }, { k: 'cur', label: t('cCur') }, { k: 'gross', label: t('cGross'), num: true }, { k: 'fee', label: t('cFee'), num: true }, { k: 'net', label: t('cNet'), num: true }, { k: 'item', label: t('cItem') }, { k: 'id', label: t('cId') }, { k: 'inT', label: t('cTotal') }],
        rows: d.txs.map((x) => ({ ...x, inT: okSet.has(x) ? t('yes') : t('no') })) },
    ] };
  } });
