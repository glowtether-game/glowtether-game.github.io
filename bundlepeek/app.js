import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop a Bear backup (.bear2bk) or TextBundle here", "sub": "Open Bear backups and TextBundle files on Windows with pictures, tags and dates, and move the notes to Obsidian. Everything stays on this PC.", "hint": "In Bear for Mac or iPhone: File › Backup notes. TextBundle folders can be opened with “Choose a folder”.", "tag": "Opens .bear2bk, .bearbk, .textpack, .zip files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save all notes at once with their pictures as Markdown, web pages or Word-ready files.", "proTitle": "Bundlepeek full version", "proBody": "With the full version you can save all notes at once with their pictures as Markdown, web pages or Word-ready files."},
  ja: {"drop": "Bear のバックアップ（.bear2bk）や TextBundle をここにドラッグ", "sub": "Bear のバックアップと TextBundle を Windows で画像・タグ・日付つきで開き、Obsidian などへ移せます。すべてこの PC の中で動きます。", "hint": "Bear の「ファイル › ノートのバックアップ」で作れます。TextBundle のフォルダーは「フォルダーを選ぶ」で開けます。", "tag": "対応する形式：.bear2bk・.bearbk・.textpack・.zip", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべてのノートを画像つきの Markdown や Web ページでまとめて保存。", "proTitle": "Bundlepeek 完全版", "proBody": "完全版でできること：すべてのノートを画像つきの Markdown や Web ページでまとめて保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'bundlepeek', name: 'Bundlepeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
