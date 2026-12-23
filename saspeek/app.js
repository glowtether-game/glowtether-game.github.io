import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop SAS data here (.sas7bdat, .xpt)", "sub": "Open SAS data sets without SAS: rows, variable labels, dates and a summary, and export to Excel or CSV. Everything stays on this PC.", "hint": ".xpt files from the FDA, NHANES and other public data also open.", "tag": "Opens .sas7bdat, .xpt files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every row as CSV or one Excel workbook.", "proTitle": "Saspeek full version", "proBody": "With the full version you can save every row as CSV or one Excel workbook."},
  ja: {"drop": "SAS のデータをここにドラッグ（.sas7bdat・.xpt）", "sub": "SAS がなくても、行・変数ラベル・日付・集計を見て、Excel や CSV に保存できます。すべてこの PC の中で動きます。", "hint": "FDA・NHANES などの公開データの .xpt も開けます。", "tag": "対応する形式：.sas7bdat・.xpt", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべての行を CSV や 1 つの Excel で保存。", "proTitle": "Saspeek 完全版", "proBody": "完全版でできること：すべての行を CSV や 1 つの Excel で保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'saspeek', name: 'Saspeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
