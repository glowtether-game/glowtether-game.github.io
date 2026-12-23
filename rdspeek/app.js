import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop R data files here (.rds, .RData, .rda)", "sub": "Open .rds and .RData files without R: data frames, matrices, factors, dates and lists, and export to Excel or CSV. Everything stays on this PC.", "hint": "Files saved with saveRDS() or save(). Data packages from journals often use them.", "tag": "Opens .rds, .rdata, .rda files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every row as CSV or one Excel workbook.", "proTitle": "Rdspeek full version", "proBody": "With the full version you can save every row as CSV or one Excel workbook."},
  ja: {"drop": "R のデータをここにドラッグ（.rds・.RData・.rda）", "sub": "R がなくても .rds・.RData のデータフレーム・行列・因子・日付・リストを見て、Excel や CSV に保存できます。すべてこの PC の中で動きます。", "hint": "saveRDS() や save() で保存したファイルです。論文の付属データでもよく使われます。", "tag": "対応する形式：.rds・.rdata・.rda", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべての行を CSV や 1 つの Excel で保存。", "proTitle": "Rdspeek 完全版", "proBody": "完全版でできること：すべての行を CSV や 1 つの Excel で保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'rdspeek', name: 'Rdspeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
