import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop SMART Notebook lessons here (.notebook)", "sub": "Open .notebook lessons without SMART Notebook: every page, the text and the pictures, ready to print or reuse. Everything stays on this PC.", "hint": "Lessons made for SMART Boards. Several files can be opened at once.", "tag": "Opens .notebook files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every page at once as pictures or one print page, and all pictures and attachments.", "proTitle": "Lessonpeek full version", "proBody": "With the full version you can save every page at once as pictures or one print page, and all pictures and attachments."},
  ja: {"drop": "SMART Notebook の教材をここにドラッグ（.notebook）", "sub": "SMART Notebook がなくても .notebook の全ページ・文字・画像を見て、印刷したり使い回したりできます。すべてこの PC の中で動きます。", "hint": "電子黒板 SMART Board 用の教材です。いくつものファイルを一度に開けます。", "tag": "対応する形式：.notebook", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべてのページを画像や印刷用ページで、画像と添付をまとめて保存。", "proTitle": "Lessonpeek 完全版", "proBody": "完全版でできること：すべてのページを画像や印刷用ページで、画像と添付をまとめて保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'lessonpeek', name: 'Lessonpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
