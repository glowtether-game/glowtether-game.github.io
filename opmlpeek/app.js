import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop OPML files or YouTube subscriptions.csv here", "sub": "See what is in an OPML file, merge several, remove duplicate feeds, and turn YouTube subscriptions into RSS feeds. Everything stays on this PC.", "hint": "Export OPML from Feedly, Inoreader, Pocket Casts and others. subscriptions.csv is in Google Takeout › YouTube.", "tag": "Opens .opml, .xml, .csv files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save one merged OPML file without duplicates and the complete list for Excel.", "proTitle": "Opmlpeek full version", "proBody": "With the full version you can save one merged OPML file without duplicates and the complete list for Excel."},
  ja: {"drop": "OPML や YouTube の subscriptions.csv をここにドラッグ", "sub": "OPML の中身を見て、いくつもの OPML をまとめ、重複したフィードを除き、YouTube の登録チャンネルを RSS にします。すべてこの PC の中で動きます。", "hint": "OPML は Feedly・Inoreader・Pocket Casts などから書き出せます。subscriptions.csv は Google Takeout の YouTube にあります。", "tag": "対応する形式：.opml・.xml・.csv", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：重複を除いてまとめた OPML と、一覧全体の Excel を保存。", "proTitle": "Opmlpeek 完全版", "proBody": "完全版でできること：重複を除いてまとめた OPML と、一覧全体の Excel を保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'opmlpeek', name: 'Opmlpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
