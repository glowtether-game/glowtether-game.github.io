import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
const T = {
  en: { drop: 'Drop Venmo statements or Cash App activity (.csv) here', sub: 'Put your Venmo statements and Cash App activity into one list: who paid whom, what for, fees, and totals by month, by year and by person. Save it for Excel or your bookkeeping.', hint: 'Venmo: venmo.com › Statements › Download CSV (one per month or a custom range). Cash App: cash.app › Activity › Statements › Export CSV.', tag: 'Several statements can be opened together; repeated payments are counted once.', tx: 'Payments', received: 'Received', sent: 'Sent', fees: 'Fees', months: 'By month', people: 'By person', years: 'By year', types: 'Kinds', when: 'Date', src: 'From', type: 'Kind', status: 'Status', who: 'Person', note: 'Note', amount: 'Amount', fee: 'Fee', account: 'Account', month: 'Month', year: 'Year', in: 'In', out: 'Out', n: 'Count', sources: 'Apps',
    freeNote: 'Free version: see every payment and total and save up to 100 rows of a table. The full version saves every payment and summary as CSV or one Excel workbook.', proTitle: 'Cashtally full version', proBody: 'Save every Venmo and Cash App payment with monthly, yearly and per-person totals as CSV or one Excel workbook.' },
  ja: { drop: 'Venmo の明細や Cash App の履歴（.csv）をここにドラッグ', sub: 'Venmo の明細と Cash App の履歴を 1 つの一覧にまとめます。誰が誰に何の支払いをしたか、手数料、月ごと・年ごと・相手ごとの合計がわかり、Excel や記帳用に保存できます。', hint: 'Venmo：venmo.com › Statements › Download CSV（月ごと、または期間を選んで）。Cash App：cash.app › Activity › Statements › Export CSV。', tag: '複数の明細をまとめて開けます。重なった支払いは 1 回として数えます。', tx: '支払い', received: '受け取り', sent: '送金', fees: '手数料', months: '月ごと', people: '相手ごと', years: '年ごと', types: '種類', when: '日付', src: 'アプリ', type: '種類', status: '状態', who: '相手', note: 'メモ', amount: '金額', fee: '手数料', account: '口座', month: '月', year: '年', in: '受け取り', out: '支払い', n: '件数', sources: 'アプリ',
    freeNote: '無料版では、すべての支払いと合計を見て、表を 100 行まで保存できます。完全版では、すべての支払いと集計を CSV や 1 つの Excel のブックで保存できます。', proTitle: 'Cashtally 完全版', proBody: 'Venmo と Cash App のすべての支払いを、月ごと・年ごと・相手ごとの合計つきで CSV や 1 つの Excel のブックで保存できます。' },
};
startApp({ key: 'cashtally', name: 'Cashtally', version: '1.0.0', T,
  async parse(list, { t, fmtMoney }) {
    const d = await parse(list); if (!d) return null;
    const usd = (v) => fmtMoney(v, 'USD');
    const m2 = (k) => ({ k, label: t(k), num: true, fmt: usd });
    return { title: `${d.tx.length} ${t('tx').toLowerCase()}`, sections: [
      { kind: 'overview', title: t('overview'), tiles: [[t('tx'), d.tx.length], [t('received'), usd(d.totalIn)], [t('sent'), usd(d.totalOut)], [t('fees'), usd(d.fees)]], charts: [{ title: t('out'), data: [...d.months].reverse().slice(-24).map((m) => [m.month.slice(2), Math.round(m.out)]) }, { title: t('in'), data: [...d.months].reverse().slice(-24).map((m) => [m.month.slice(2), Math.round(m.in)]) }], lists: [{ title: t('people'), rows: d.people.slice(0, 12).map((p) => [p.who, usd(p.in + p.out)]) }, { title: t('sources'), rows: d.sources }, { title: t('types'), rows: d.types }] },
      { kind: 'table', title: t('tx'), cols: [{ k: 'time', label: t('when') }, { k: 'src', label: t('src') }, { k: 'type', label: t('type') }, { k: 'status', label: t('status') }, { k: 'who', label: t('who') }, { k: 'note', label: t('note'), wrap: true }, { k: 'amount', label: t('amount'), num: true, fmt: usd }, { k: 'fee', label: t('fee'), num: true, fmt: usd }, { k: 'funding', label: t('account') }], rows: d.tx },
      { kind: 'table', title: t('people'), cols: [{ k: 'who', label: t('who') }, m2('in'), m2('out'), { k: 'n', label: t('n'), num: true }], rows: d.people },
      { kind: 'table', title: t('months'), cols: [{ k: 'month', label: t('month') }, m2('in'), m2('out'), { k: 'fees', label: t('fees'), num: true, fmt: usd }, { k: 'n', label: t('n'), num: true }], rows: d.months },
      { kind: 'table', title: t('years'), cols: [{ k: 'year', label: t('year') }, m2('in'), m2('out'), { k: 'fees', label: t('fees'), num: true, fmt: usd }, { k: 'n', label: t('n'), num: true }], rows: d.years },
    ] };
  } });
