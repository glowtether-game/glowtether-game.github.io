import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your Tumblr export (.zip) or its folder here", "sub": "Read your Tumblr export as posts with pictures, dates and tags, and save the whole blog as Markdown. Everything stays on this PC.", "hint": "Tumblr: blog settings › Export › Export blog. It can take a few days.", "tag": "Opens .zip, .html files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save the whole blog with pictures as Markdown, or every post as web pages.", "proTitle": "Tumblback full version", "proBody": "With the full version you can save the whole blog with pictures as Markdown, or every post as web pages."},
  ja: {"drop": "Tumblr の書き出し（.zip）かフォルダーをここにドラッグ", "sub": "Tumblr の書き出しを画像・日付・タグつきの投稿として読み、ブログ全体を Markdown で保存します。すべてこの PC の中で動きます。", "hint": "Tumblr のブログ設定の「エクスポート」で作れます。届くまで数日かかることがあります。", "tag": "対応する形式：.zip・.html", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：ブログ全体を画像つきの Markdown で、すべての投稿を Web ページで保存。", "proTitle": "Tumblback 完全版", "proBody": "完全版でできること：ブログ全体を画像つきの Markdown で、すべての投稿を Web ページで保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'tumblback', name: 'Tumblback', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
