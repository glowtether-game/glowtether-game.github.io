import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop MATLAB data files here (.mat)", "sub": "Open .mat files without MATLAB: matrices, text, structs and cells, and export to Excel, CSV or JSON. Everything stays on this PC.", "hint": "Files saved with -v7 or older. For -v7.3 files, save again with save(…, \"-v7\").", "tag": "Opens .mat files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every variable as one Excel workbook, CSV files or JSON.", "proTitle": "Matpeek full version", "proBody": "With the full version you can save every variable as one Excel workbook, CSV files or JSON."},
  ja: {"drop": "MATLAB のデータをここにドラッグ（.mat）", "sub": "MATLAB がなくても .mat の行列・文字・構造体・セルを見て、Excel・CSV・JSON に保存できます。すべてこの PC の中で動きます。", "hint": "-v7 以前で保存したファイルです。-v7.3 のものは save(…, \"-v7\") で保存し直してください。", "tag": "対応する形式：.mat", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべての変数を 1 つの Excel・CSV・JSON で保存。", "proTitle": "Matpeek 完全版", "proBody": "完全版でできること：すべての変数を 1 つの Excel・CSV・JSON で保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'matpeek', name: 'Matpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
