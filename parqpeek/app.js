import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop Parquet files here (.parquet)", "sub": "Open Apache Parquet files without Python or Spark: rows, schema and column summary, and export to Excel or CSV. Everything stays on this PC.", "hint": "Several parts of one data set are joined into one table.", "tag": "Opens .parquet, .parq, .pq files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every loaded row as CSV or one Excel workbook.", "proTitle": "Parqpeek full version", "proBody": "With the full version you can save every loaded row as CSV or one Excel workbook."},
  ja: {"drop": "Parquet ファイルをここにドラッグ（.parquet）", "sub": "Python や Spark がなくても Parquet の行・スキーマ・列のまとめを見て、Excel や CSV に保存できます。すべてこの PC の中で動きます。", "hint": "1 つのデータセットを分けたファイルは、1 つの表につなぎます。", "tag": "対応する形式：.parquet・.parq・.pq", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：読み込んだすべての行を CSV や 1 つの Excel で保存。", "proTitle": "Parqpeek 完全版", "proBody": "完全版でできること：読み込んだすべての行を CSV や 1 つの Excel で保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'parqpeek', name: 'Parqpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
