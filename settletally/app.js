import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop Amazon settlement reports here (.txt or .csv)", "sub": "See what Amazon really paid you: sales, refunds, referral, FBA and ad fees, and the net per product and month. Everything stays on this PC.", "hint": "Seller Central › Payments › Reports Repository: settlement “Flat file V2”, or date range “Transaction” reports. Open several at once.", "tag": "Opens .txt, .csv files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every table for Excel or bookkeeping, with every line.", "proTitle": "Settletally full version", "proBody": "With the full version you can save every table for Excel or bookkeeping, with every line."},
  ja: {"drop": "Amazon の決済レポートをここにドラッグ（.txt・.csv）", "sub": "Amazon からの入金の中身を、売上・返金・販売手数料・FBA・広告に分け、商品ごと・月ごとの差引を見られます。すべてこの PC の中で動きます。", "hint": "セラーセントラルの「ペイメント › レポート」から、決済の Flat File V2 か、期間指定の「トランザクション」レポートを保存します。いくつでも一度に開けます。", "tag": "対応する形式：.txt・.csv", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべての行を含む表を Excel や記帳用に保存。", "proTitle": "Settletally 完全版", "proBody": "完全版でできること：すべての行を含む表を Excel や記帳用に保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'settletally', name: 'Settletally', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
