import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop eBay reports here (transaction report or orders report, .csv)", "sub": "See what is left after eBay fees, shipping labels and refunds, by month, year and item. Everything stays on this PC.", "hint": "Seller Hub › Payments › Reports › Transaction report. Orders reports work too, without fees.", "tag": "Opens .csv files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every table for Excel or your tax records.", "proTitle": "Auctally full version", "proBody": "With the full version you can save every table for Excel or your tax records."},
  ja: {"drop": "eBay のレポートをここにドラッグ（取引レポート・注文レポート、.csv）", "sub": "eBay の手数料・配送ラベル・返金を引いて残る金額を、月・年・商品ごとに見られます。すべてこの PC の中で動きます。", "hint": "Seller Hub の「Payments › Reports › Transaction report」がおすすめです。注文レポートも開けます（手数料は入っていません）。", "tag": "対応する形式：.csv", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべての表を Excel や申告の記録用に保存。", "proTitle": "Auctally 完全版", "proBody": "完全版でできること：すべての表を Excel や申告の記録用に保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'auctally', name: 'Auctally', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
