import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop a Scrivener project folder (.scriv) or its zip here", "sub": "Open Scrivener projects without Scrivener: the binder, every text, synopses and notes, and the whole manuscript as Word. Everything stays on this PC.", "hint": "Use “Choose a folder” and pick the folder that ends with .scriv.", "tag": "Opens .zip, .scrivx files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save the whole manuscript in order as one Word file, and every document at once.", "proTitle": "Scrivpeek full version", "proBody": "With the full version you can save the whole manuscript in order as one Word file, and every document at once."},
  ja: {"drop": "Scrivener のプロジェクト（.scriv フォルダー）か、その zip をここにドラッグ", "sub": "Scrivener がなくてもプロジェクトを開き、バインダー・本文・あらすじ・メモを読み、原稿全体を Word で保存できます。すべてこの PC の中で動きます。", "hint": "「フォルダーを選ぶ」で、名前が .scriv で終わるフォルダーを選んでください。", "tag": "対応する形式：.zip・.scrivx", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：原稿全体を順番どおり 1 つの Word で、すべての文書をまとめて保存。", "proTitle": "Scrivpeek 完全版", "proBody": "完全版でできること：原稿全体を順番どおり 1 つの Word で、すべての文書をまとめて保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'scrivpeek', name: 'Scrivpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
