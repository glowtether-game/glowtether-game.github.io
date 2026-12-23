import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your read-later exports here (.csv, .zip)", "sub": "Join your saved articles from Instapaper, Raindrop, Omnivore, Reader and Matter, and move them to another app. Everything stays on this PC.", "hint": "Instapaper, Raindrop.io, Omnivore, Readwise Reader and Matter. Open several to join them.", "tag": "Opens .csv, .zip, .json files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save import files for other apps, bookmarks and the whole list for Excel.", "proTitle": "Readback full version", "proBody": "With the full version you can save import files for other apps, bookmarks and the whole list for Excel."},
  ja: {"drop": "あとで読むアプリの書き出しをここにドラッグ（.csv・.zip）", "sub": "Instapaper・Raindrop・Omnivore・Reader・Matter の保存記事を 1 つにまとめ、別のアプリへ移します。すべてこの PC の中で動きます。", "hint": "Instapaper・Raindrop.io・Omnivore・Readwise Reader・Matter に対応。いくつも開くと 1 つにまとめます。", "tag": "対応する形式：.csv・.zip・.json", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：別のアプリ用の取り込みファイル・ブックマーク・一覧の Excel を保存。", "proTitle": "Readback 完全版", "proBody": "完全版でできること：別のアプリ用の取り込みファイル・ブックマーク・一覧の Excel を保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'readback', name: 'Readback', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
