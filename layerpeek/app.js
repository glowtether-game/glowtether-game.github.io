import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop a Sketch file here (.sketch)", "sub": "Open .sketch files on Windows: see the artboards, take out pictures, texts, colours and fonts. No Mac needed. Everything stays on this PC.", "hint": "Files saved with Sketch 43 or newer.", "tag": "Opens .sketch files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save all artboards and pictures at once, texts for Excel and colours as CSS.", "proTitle": "Layerpeek full version", "proBody": "With the full version you can save all artboards and pictures at once, texts for Excel and colours as CSS."},
  ja: {"drop": "Sketch のファイルをここにドラッグ（.sketch）", "sub": "Mac がなくても .sketch のアートボードを見て、画像・文字・色・フォントを取り出せます。すべてこの PC の中で動きます。", "hint": "Sketch 43 以降で保存したファイルを開けます。", "tag": "対応する形式：.sketch", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべてのアートボードと画像、文字の Excel、色の CSS を保存。", "proTitle": "Layerpeek 完全版", "proBody": "完全版でできること：すべてのアートボードと画像、文字の Excel、色の CSS を保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'layerpeek', name: 'Layerpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
