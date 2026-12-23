import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your Shopify orders export here (orders_export.csv)", "sub": "Turn a Shopify orders CSV into sales by month, best products, customers, discounts and taxes, one line per order. Everything stays on this PC.", "hint": "Shopify admin › Orders › Export › All orders, CSV for Excel.", "tag": "Opens .csv, .zip files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save orders, products, customers and monthly reports for Excel.", "proTitle": "Storetally full version", "proBody": "With the full version you can save orders, products, customers and monthly reports for Excel."},
  ja: {"drop": "Shopify の注文の書き出しをここにドラッグ（orders_export.csv）", "sub": "Shopify の注文の CSV を、月ごとの売上・よく売れた商品・顧客・割引・税にまとめ、1 注文 1 行に直します。すべてこの PC の中で動きます。", "hint": "Shopify の管理画面「注文管理 › エクスポート」で、すべての注文を CSV で保存します。", "tag": "対応する形式：.csv・.zip", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：注文・商品・顧客・月ごとの集計を Excel で保存。", "proTitle": "Storetally 完全版", "proBody": "完全版でできること：注文・商品・顧客・月ごとの集計を Excel で保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'storetally', name: 'Storetally', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
