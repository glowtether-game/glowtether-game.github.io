import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop Stripe CSV exports here (balance history, payments)", "sub": "Add up Stripe payments, fees, refunds, disputes and payouts by month, year and customer. Everything stays on this PC.", "hint": "Stripe Dashboard › Balances › All activity › Export, or Payments › Export.", "tag": "Opens .csv files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every table for Excel or bookkeeping.", "proTitle": "Feetally full version", "proBody": "With the full version you can save every table for Excel or bookkeeping."},
  ja: {"drop": "Stripe の CSV をここにドラッグ（残高の履歴・支払い）", "sub": "Stripe の支払い・手数料・返金・異議申し立て・入金を、月・年・顧客ごとに集計します。すべてこの PC の中で動きます。", "hint": "Stripe の「残高 › すべての取引 › エクスポート」か「支払い › エクスポート」で保存できます。", "tag": "対応する形式：.csv", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべての表を Excel や記帳用に保存。", "proTitle": "Feetally 完全版", "proBody": "完全版でできること：すべての表を Excel や記帳用に保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'feetally', name: 'Feetally', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
