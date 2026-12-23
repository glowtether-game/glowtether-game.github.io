import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop Procreate files here (.procreate, .brushset, .swatches)", "sub": "See Procreate artworks, brush sets and palettes on Windows, with canvas size, layers and drawing time. Everything stays on this PC.", "hint": "On the iPad: Actions › Share › Procreate, then copy the file to the PC.", "tag": "Opens .procreate, .brush, .brushset, .swatches files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every preview, brush picture and time-lapse part at once, and palettes for other apps.", "proTitle": "Artpeek full version", "proBody": "With the full version you can save every preview, brush picture and time-lapse part at once, and palettes for other apps."},
  ja: {"drop": "Procreate のファイルをここにドラッグ（.procreate・.brushset・.swatches）", "sub": "Procreate の作品・ブラシセット・パレットを Windows で見て、キャンバスの大きさ・レイヤー・制作時間も分かります。すべてこの PC の中で動きます。", "hint": "iPad の「アクション › 共有 › Procreate」で保存し、PC へ移してください。", "tag": "対応する形式：.procreate・.brush・.brushset・.swatches", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべてのプレビュー・ブラシ画像・タイムラプスと、ほかのアプリ用のパレットを保存。", "proTitle": "Artpeek 完全版", "proBody": "完全版でできること：すべてのプレビュー・ブラシ画像・タイムラプスと、ほかのアプリ用のパレットを保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'artpeek', name: 'Artpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
