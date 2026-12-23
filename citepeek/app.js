import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop reference lists here (.bib, .ris, .enw, .nbib)", "sub": "Open reference lists, find duplicates and missing fields, and convert between BibTeX, RIS and a Word list. Everything stays on this PC.", "hint": "Exports from Zotero, Mendeley, EndNote, PubMed, Google Scholar and journal sites.", "tag": "Opens .bib, .ris, .enw, .nbib, .xml files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save one clean BibTeX or RIS file, a Word reference list and the table for Excel.", "proTitle": "Citepeek full version", "proBody": "With the full version you can save one clean BibTeX or RIS file, a Word reference list and the table for Excel."},
  ja: {"drop": "文献リストをここにドラッグ（.bib・.ris・.enw・.nbib）", "sub": "文献リストを開き、重複と足りない項目を見つけ、BibTeX・RIS・Word の文献リストに変換します。すべてこの PC の中で動きます。", "hint": "Zotero・Mendeley・EndNote・PubMed・Google Scholar・雑誌サイトの書き出しを開けます。", "tag": "対応する形式：.bib・.ris・.enw・.nbib・.xml", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：重複を除いた BibTeX・RIS、Word の文献リスト、Excel の表を保存。", "proTitle": "Citepeek 完全版", "proBody": "完全版でできること：重複を除いた BibTeX・RIS、Word の文献リスト、Excel の表を保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'citepeek', name: 'Citepeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
