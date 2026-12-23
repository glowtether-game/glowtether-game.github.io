import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop a Final Draft script (.fdx) here", "sub": "Read .fdx screenplays without Final Draft, see scenes, characters and line counts, and convert to Fountain or Word. Everything stays on this PC.", "hint": "Highland, Fade In, WriterDuet and Celtx can also save .fdx.", "tag": "Opens .fdx files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save the script as Fountain or Word and every list for Excel.", "proTitle": "Fdxpeek full version", "proBody": "With the full version you can save the script as Fountain or Word and every list for Excel."},
  ja: {"drop": "Final Draft の脚本（.fdx）をここにドラッグ", "sub": "Final Draft がなくても .fdx の脚本を読み、シーン・登場人物・せりふの数を見て、Fountain や Word に変換します。すべてこの PC の中で動きます。", "hint": "Highland・Fade In・WriterDuet・Celtx も .fdx で保存できます。", "tag": "対応する形式：.fdx", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：脚本を Fountain や Word で、すべての一覧を Excel で保存。", "proTitle": "Fdxpeek 完全版", "proBody": "完全版でできること：脚本を Fountain や Word で、すべての一覧を Excel で保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'fdxpeek', name: 'Fdxpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
