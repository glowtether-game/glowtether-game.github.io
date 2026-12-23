import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop time entries here (Toggl, Clockify or Harvest CSV)", "sub": "Make timesheets, client reports and invoice lines from Toggl, Clockify or Harvest exports, without a paid plan. Everything stays on this PC.", "hint": "Export the detailed report as CSV.", "tag": "Opens .csv files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save the client report in Word and every table for Excel.", "proTitle": "Timetally full version", "proBody": "With the full version you can save the client report in Word and every table for Excel."},
  ja: {"drop": "作業時間の CSV をここにドラッグ（Toggl・Clockify・Harvest）", "sub": "Toggl・Clockify・Harvest の書き出しから、タイムシート・クライアント用の報告・請求の明細を作ります。すべてこの PC の中で動きます。", "hint": "「詳細レポート」を CSV で書き出してください。", "tag": "対応する形式：.csv", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：Word のクライアント用報告と、すべての表の Excel を保存。", "proTitle": "Timetally 完全版", "proBody": "完全版でできること：Word のクライアント用報告と、すべての表の Excel を保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'timetally', name: 'Timetally', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
