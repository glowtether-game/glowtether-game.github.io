import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop StorableSidebar.json from Arc here", "sub": "Move your Arc spaces, folders and pinned tabs to Chrome, Edge, Firefox or any browser as a bookmarks file. Everything stays on this PC.", "hint": "Windows: %LocalAppData%\\Packages\\TheBrowserCompany.Arc_…\\LocalCache\\Local\\Arc. Mac: ~/Library/Application Support/Arc.", "tag": "Opens .json files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save all tabs, one bookmarks file per space, and Markdown.", "proTitle": "Arcback full version", "proBody": "With the full version you can save all tabs, one bookmarks file per space, and Markdown."},
  ja: {"drop": "Arc の StorableSidebar.json をここにドラッグ", "sub": "Arc のスペース・フォルダー・ピン留めしたタブを、Chrome・Edge・Firefox などに入るブックマークにします。すべてこの PC の中で動きます。", "hint": "Windows は %LocalAppData%\\Packages\\TheBrowserCompany.Arc_…\\LocalCache\\Local\\Arc、Mac は ~/Library/Application Support/Arc にあります。", "tag": "対応する形式：.json", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべてのタブ、スペースごとのブックマーク、Markdown を保存。", "proTitle": "Arcback 完全版", "proBody": "完全版でできること：すべてのタブ、スペースごとのブックマーク、Markdown を保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'arcback', name: 'Arcback', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
