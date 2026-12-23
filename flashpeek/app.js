import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop Anki decks here (.apkg, .colpkg)", "sub": "Look inside Anki decks without Anki, search every card, and convert them for Quizlet, Excel or printing. Everything stays on this PC.", "hint": "Shared decks from AnkiWeb and your own exports.", "tag": "Opens .apkg, .colpkg files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save all cards for Quizlet, Excel or printing, and every picture and sound at once.", "proTitle": "Flashpeek full version", "proBody": "With the full version you can save all cards for Quizlet, Excel or printing, and every picture and sound at once."},
  ja: {"drop": "Anki のデッキをここにドラッグ（.apkg・.colpkg）", "sub": "Anki がなくてもデッキの中を見て、すべてのカードを検索し、Quizlet・Excel・印刷用に変換します。すべてこの PC の中で動きます。", "hint": "AnkiWeb の共有デッキや、自分の書き出しを開けます。", "tag": "対応する形式：.apkg・.colpkg", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべてのカードを Quizlet・Excel・印刷用に、画像と音声をまとめて保存。", "proTitle": "Flashpeek 完全版", "proBody": "完全版でできること：すべてのカードを Quizlet・Excel・印刷用に、画像と音声をまとめて保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'flashpeek', name: 'Flashpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
