import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your Notion export (.zip) here", "sub": "Read a Notion export offline and clean it up: file names without the 32-letter IDs, working links, databases as tables. Everything stays on this PC.", "hint": "In Notion: Settings › General › Export all workspace content (Markdown & CSV or HTML), or “Export” in a page menu.", "tag": "Opens .zip, .md, .csv, .html files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save the cleaned export with repaired links, every page at once and every database as Excel.", "proTitle": "Pagekeep full version", "proBody": "With the full version you can save the cleaned export with repaired links, every page at once and every database as Excel."},
  ja: {"drop": "Notion の書き出し（.zip）をここにドラッグ", "sub": "Notion の書き出しをオフラインで読み、ファイル名の長い ID を消して、リンクを直し、データベースを表で見られます。すべてこの PC の中で動きます。", "hint": "Notion の「設定 › 一般 › すべてのワークスペースコンテンツをエクスポート」（Markdown と CSV、または HTML）、またはページのメニューの「エクスポート」で保存できます。", "tag": "対応する形式：.zip・.md・.csv・.html", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：きれいにした書き出し（リンク修正済み）、すべてのページ、すべてのデータベースの Excel を保存。", "proTitle": "Pagekeep 完全版", "proBody": "完全版でできること：きれいにした書き出し（リンク修正済み）、すべてのページ、すべてのデータベースの Excel を保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'pagekeep', name: 'Pagekeep', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
