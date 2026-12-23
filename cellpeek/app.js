import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop Jupyter notebooks here (.ipynb)", "sub": "Read .ipynb notebooks without Python: text, code, tables and charts, and save them as Word, a script or pictures. Everything stays on this PC.", "hint": "Also notebooks from Google Colab, Kaggle and VS Code.", "tag": "Opens .ipynb files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save notebooks as Word or a script, and every chart at once.", "proTitle": "Cellpeek full version", "proBody": "With the full version you can save notebooks as Word or a script, and every chart at once."},
  ja: {"drop": "Jupyter ノートブックをここにドラッグ（.ipynb）", "sub": "Python がなくても .ipynb の文章・コード・表・グラフを読み、Word・スクリプト・画像で保存できます。すべてこの PC の中で動きます。", "hint": "Google Colab・Kaggle・VS Code のノートブックも開けます。", "tag": "対応する形式：.ipynb", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：ノートブックを Word やスクリプトで、すべてのグラフをまとめて保存。", "proTitle": "Cellpeek 完全版", "proBody": "完全版でできること：ノートブックを Word やスクリプトで、すべてのグラフをまとめて保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'cellpeek', name: 'Cellpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
