import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your Ghost export (.json) here", "sub": "Read a Ghost export and turn posts and pages into Markdown with tags, authors and dates for Hugo, Astro or Jekyll. Everything stays on this PC.", "hint": "Ghost Admin › Settings › Import/Export › Export content. A members .csv can be added.", "tag": "Opens .json, .csv, .zip files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every post at once as Markdown, web pages or a list for Excel.", "proTitle": "Ghostpeek full version", "proBody": "With the full version you can save every post at once as Markdown, web pages or a list for Excel."},
  ja: {"drop": "Ghost の書き出し（.json）をここにドラッグ", "sub": "Ghost の書き出しを読み、記事と固定ページをタグ・著者・日付つきの Markdown にして Hugo・Astro・Jekyll へ移します。すべてこの PC の中で動きます。", "hint": "Ghost の管理画面「Settings › Import/Export › Export content」で保存できます。会員の .csv もいっしょに開けます。", "tag": "対応する形式：.json・.csv・.zip", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべての記事を Markdown・Web ページ・Excel の一覧で保存。", "proTitle": "Ghostpeek 完全版", "proBody": "完全版でできること：すべての記事を Markdown・Web ページ・Excel の一覧で保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'ghostpeek', name: 'Ghostpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
