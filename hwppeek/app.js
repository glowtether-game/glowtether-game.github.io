import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop Korean documents here (.hwp, .hwpx)", "sub": "Read Hangul Word Processor files without Hangul: text, tables and pictures, and save them as Word. Everything stays on this PC.", "hint": "HWP is the format of Hangul Word Processor, used by Korean schools, offices and authorities.", "tag": "Opens .hwp, .hwpx files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save as Word, every document at once and every table for Excel.", "proTitle": "Hwppeek full version", "proBody": "With the full version you can save as Word, every document at once and every table for Excel."},
  ja: {"drop": "韓国の文書をここにドラッグ（.hwp・.hwpx）", "sub": "ハングル（韓国のワープロ）がなくても HWP・HWPX の本文・表・画像を読み、Word で保存できます。すべてこの PC の中で動きます。", "hint": "HWP は韓国の学校・会社・役所で使われているワープロ「ハングル」の形式です。", "tag": "対応する形式：.hwp・.hwpx", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：Word への保存、すべての文書の一括保存、すべての表の Excel 保存。", "proTitle": "Hwppeek 完全版", "proBody": "完全版でできること：Word への保存、すべての文書の一括保存、すべての表の Excel 保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'hwppeek', name: 'Hwppeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
