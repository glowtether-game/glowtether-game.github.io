import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your Airbnb transaction history here (.csv)", "sub": "See Airbnb earnings by month, year and listing: nights, service fees, price per night and payouts. Everything stays on this PC.", "hint": "Airbnb › Menu › Earnings › Reports or Transaction history › Download CSV. A reservations.csv can be added.", "tag": "Opens .csv files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save the yearly report and every table for Excel or your tax records.", "proTitle": "Hosttally full version", "proBody": "With the full version you can save the yearly report and every table for Excel or your tax records."},
  ja: {"drop": "Airbnb の取引履歴をここにドラッグ（.csv）", "sub": "Airbnb の収入を月・年・リスティングごとに。泊数・サービス料・1 泊あたりの金額・入金が分かります。すべてこの PC の中で動きます。", "hint": "Airbnb の「収入 › 取引履歴」から CSV を保存します。予約一覧の reservations.csv もいっしょに開けます。", "tag": "対応する形式：.csv", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：年ごとのまとめとすべての表を Excel や申告の記録用に保存。", "proTitle": "Hosttally 完全版", "proBody": "完全版でできること：年ごとのまとめとすべての表を Excel や申告の記録用に保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'hosttally', name: 'Hosttally', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
