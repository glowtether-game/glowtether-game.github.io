import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your workout export here (Strong, Hevy or FitNotes CSV)", "sub": "See personal records, estimated 1RM, volume and progress for every exercise from your Strong or Hevy data. Everything stays on this PC.", "hint": "Strong: Settings › Export data. Hevy: Settings › Export & import data.", "tag": "Opens .csv files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every set and record for Excel and a Strong-format file for other apps.", "proTitle": "Liftlog full version", "proBody": "With the full version you can save every set and record for Excel and a Strong-format file for other apps."},
  ja: {"drop": "トレーニングの書き出しをここにドラッグ（Strong・Hevy・FitNotes の CSV）", "sub": "Strong・Hevy のデータから、種目ごとの自己ベスト・推定 1RM・総重量・伸びを見られます。すべてこの PC の中で動きます。", "hint": "Strong は「Settings › Export data」、Hevy は「Settings › Export & Import Data」で保存できます。", "tag": "対応する形式：.csv", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべてのセットと記録の Excel、ほかのアプリ用の Strong 形式を保存。", "proTitle": "Liftlog 完全版", "proBody": "完全版でできること：すべてのセットと記録の Excel、ほかのアプリ用の Strong 形式を保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'liftlog', name: 'Liftlog', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
