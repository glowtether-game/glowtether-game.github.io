import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop mind maps here (.xmind, .mm, .mmap)", "sub": "Open XMind, FreeMind, Freeplane and MindManager maps without those programs, and turn them into OPML, Word, Markdown or a picture. Everything stays on this PC.", "hint": "Several maps can be opened at once.", "tag": "Opens .xmind, .mm, .mmap files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can convert to OPML, FreeMind and Word, and save every map at once.", "proTitle": "Mindpeek full version", "proBody": "With the full version you can convert to OPML, FreeMind and Word, and save every map at once."},
  ja: {"drop": "マインドマップをここにドラッグ（.xmind・.mm・.mmap）", "sub": "XMind・FreeMind・Freeplane・MindManager のマップを、元のソフトなしで開き、OPML・Word・Markdown・画像に変換します。すべてこの PC の中で動きます。", "hint": "いくつものマップを一度に開けます。", "tag": "対応する形式：.xmind・.mm・.mmap", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：OPML・FreeMind・Word への変換と、すべてのマップの一括保存。", "proTitle": "Mindpeek 完全版", "proBody": "完全版でできること：OPML・FreeMind・Word への変換と、すべてのマップの一括保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'mindpeek', name: 'Mindpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
