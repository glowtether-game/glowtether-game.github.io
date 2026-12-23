import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your Substack export (.zip) here", "sub": "Read a Substack export offline, turn posts into Markdown for another platform and get a member file for Ghost. Everything stays on this PC.", "hint": "In your publication: Settings › Import / Export › Create new export.", "tag": "Opens .zip, .csv files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every post at once as Markdown, the subscriber list for Excel and a member import file.", "proTitle": "Letterback full version", "proBody": "With the full version you can save every post at once as Markdown, the subscriber list for Excel and a member import file."},
  ja: {"drop": "Substack の書き出し（.zip）をここにドラッグ", "sub": "Substack の書き出しをオフラインで読み、記事を別のサービス用の Markdown に、購読者を Ghost 用の会員ファイルにします。すべてこの PC の中で動きます。", "hint": "自分の Substack の「Settings › Import / Export › Create new export」で作れます。", "tag": "対応する形式：.zip・.csv", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべての記事の Markdown、購読者の Excel、会員の取り込みファイルを保存。", "proTitle": "Letterback 完全版", "proBody": "完全版でできること：すべての記事の Markdown、購読者の Excel、会員の取り込みファイルを保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'letterback', name: 'Letterback', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
