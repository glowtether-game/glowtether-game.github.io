import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your “iCloud Notes” zip or folder here", "sub": "Read the iCloud Notes copy from Apple on Windows, with folders, dates and attachments, and save it as Markdown. Everything stays on this PC.", "hint": "Ask for a copy at privacy.apple.com › Request a copy of your data › iCloud Notes. Apple sends a zip.", "tag": "Opens .zip, .txt files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every note at once with attachments as Markdown or web pages.", "proTitle": "Noteback full version", "proBody": "With the full version you can save every note at once with attachments as Markdown or web pages."},
  ja: {"drop": "「iCloud のメモ」の zip かフォルダーをここにドラッグ", "sub": "Apple から届いた iCloud のメモのコピーを Windows でフォルダー・日付・添付つきで読み、Markdown で保存します。すべてこの PC の中で動きます。", "hint": "privacy.apple.com の「データのコピーをリクエスト」で「iCloud のメモ」を選ぶと、Apple から zip が届きます。", "tag": "対応する形式：.zip・.txt", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべてのメモを添付つきの Markdown や Web ページでまとめて保存。", "proTitle": "Noteback 完全版", "proBody": "完全版でできること：すべてのメモを添付つきの Markdown や Web ページでまとめて保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'noteback', name: 'Noteback', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
