import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop an Adobe XD file here (.xd)", "sub": "Look inside .xd files without Adobe XD: artboards, texts, colours and pictures, saved as PNG, SVG or CSS. Everything stays on this PC.", "hint": "The file must be saved on your PC. Cloud documents can be saved as a local copy in XD.", "tag": "Opens .xd files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save all artboards and pictures at once, texts for Excel and colours as CSS.", "proTitle": "Xdpeek full version", "proBody": "With the full version you can save all artboards and pictures at once, texts for Excel and colours as CSS."},
  ja: {"drop": "Adobe XD のファイルをここにドラッグ（.xd）", "sub": "Adobe XD がなくても .xd のアートボード・文字・色・画像を見て、PNG・SVG・CSS で保存できます。すべてこの PC の中で動きます。", "hint": "PC に保存されたファイルを開きます。クラウドのファイルは XD で「ローカルドキュメントとして保存」してください。", "tag": "対応する形式：.xd", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべてのアートボードと画像、文字の Excel、色の CSS を保存。", "proTitle": "Xdpeek 完全版", "proBody": "完全版でできること：すべてのアートボードと画像、文字の Excel、色の CSS を保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'xdpeek', name: 'Xdpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
