import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your WHOOP or Oura export here", "sub": "See recovery, sleep, HRV and heart rate by day, month and weekday from your WHOOP or Oura export. Everything stays on this PC.", "hint": "WHOOP: More › App settings › Data export. Oura: cloud.ouraring.com › Export data or Trends.", "tag": "Opens .zip, .csv, .json files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every day, month and workout for Excel.", "proTitle": "Ringlog full version", "proBody": "With the full version you can save every day, month and workout for Excel."},
  ja: {"drop": "WHOOP か Oura の書き出しをここにドラッグ", "sub": "WHOOP・Oura の書き出しから、回復・睡眠・心拍変動・心拍を日・月・曜日ごとに見られます。すべてこの PC の中で動きます。", "hint": "WHOOP は「More › App settings › Data export」、Oura は cloud.ouraring.com の「Export data」か Trends で保存できます。", "tag": "対応する形式：.zip・.csv・.json", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：日・月・運動のすべてを Excel で保存。", "proTitle": "Ringlog 完全版", "proBody": "完全版でできること：日・月・運動のすべてを Excel で保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'ringlog', name: 'Ringlog', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
