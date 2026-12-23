import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your Tinder or Hinge data here (data.json, matches.json)", "sub": "See your likes, matches and messages by month from your own Tinder or Hinge data download. Everything stays on this PC.", "hint": "Tinder: account.gotinder.com/data. Hinge: Settings › Download my data. It arrives by mail.", "tag": "Opens .json, .zip files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every day and month for Excel and all your messages at once.", "proTitle": "Matchlog full version", "proBody": "With the full version you can save every day and month for Excel and all your messages at once."},
  ja: {"drop": "Tinder・Hinge のデータをここにドラッグ（data.json・matches.json）", "sub": "自分の Tinder・Hinge のデータから、いいね・マッチ・メッセージを月ごとに見られます。すべてこの PC の中で動きます。", "hint": "Tinder は account.gotinder.com/data、Hinge は「Settings › Download my data」で申し込むとメールで届きます。", "tag": "対応する形式：.json・.zip", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：日ごと・月ごとの Excel と、すべてのメッセージの一括保存。", "proTitle": "Matchlog 完全版", "proBody": "完全版でできること：日ごと・月ごとの Excel と、すべてのメッセージの一括保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'matchlog', name: 'Matchlog', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
