import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your Medium export (.zip) here", "sub": "Turn a Medium export into clean Markdown with front matter, and read your stories, drafts and responses offline. Everything stays on this PC.", "hint": "medium.com › Settings › Security and apps › Download your information.", "tag": "Opens .zip, .html files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every story at once as Markdown with front matter, web pages or a list for Excel.", "proTitle": "Storyback full version", "proBody": "With the full version you can save every story at once as Markdown with front matter, web pages or a list for Excel."},
  ja: {"drop": "Medium の書き出し（.zip）をここにドラッグ", "sub": "Medium の書き出しを、日付などつきのきれいな Markdown にし、記事・下書き・返信をオフラインで読めます。すべてこの PC の中で動きます。", "hint": "medium.com の「Settings › Security and apps › Download your information」で受け取れます。", "tag": "対応する形式：.zip・.html", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべての記事を日付などつきの Markdown・Web ページ・Excel の一覧で保存。", "proTitle": "Storyback 完全版", "proBody": "完全版でできること：すべての記事を日付などつきの Markdown・Web ページ・Excel の一覧で保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'storyback', name: 'Storyback', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
