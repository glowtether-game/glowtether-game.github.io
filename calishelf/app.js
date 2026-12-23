import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop metadata.db from your Calibre library here", "sub": "Look through a Calibre library without Calibre: books, series, ratings, formats and covers, and a list to print or for Excel. Everything stays on this PC.", "hint": "The file is in your Calibre Library folder. Choose the whole folder to see the covers too.", "tag": "Opens .db files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save the whole list for Excel and a printable reading list.", "proTitle": "Calishelf full version", "proBody": "With the full version you can save the whole list for Excel and a printable reading list."},
  ja: {"drop": "Calibre ライブラリーの metadata.db をここにドラッグ", "sub": "Calibre がなくても、蔵書のシリーズ・評価・形式・表紙を見て、印刷用や Excel の一覧を作れます。すべてこの PC の中で動きます。", "hint": "Calibre ライブラリーのフォルダーにあります。フォルダーごと選ぶと、表紙も見られます。", "tag": "対応する形式：.db", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：一覧全体の Excel と、印刷用の蔵書リストを保存。", "proTitle": "Calishelf 完全版", "proBody": "完全版でできること：一覧全体の Excel と、印刷用の蔵書リストを保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'calishelf', name: 'Calishelf', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
