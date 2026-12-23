import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop rekordbox.xml, collection.nml or Serato crates here", "sub": "Read DJ libraries without the software, print set lists with BPM and key, and move playlists and cues to rekordbox. Everything stays on this PC.", "hint": "rekordbox: File › Export Collection in xml format. Traktor: collection.nml in its folder. Serato: _Serato_ › Subcrates.", "tag": "Opens .xml, .nml, .crate files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every playlist as M3U8, a rekordbox XML with cues and the library for Excel.", "proTitle": "Cratepeek full version", "proBody": "With the full version you can save every playlist as M3U8, a rekordbox XML with cues and the library for Excel."},
  ja: {"drop": "rekordbox.xml・collection.nml・Serato の crate をここにドラッグ", "sub": "DJ ソフトがなくてもライブラリを読み、BPM とキーつきのセットリストを作り、プレイリストとキューを rekordbox へ移します。すべてこの PC の中で動きます。", "hint": "rekordbox は「ファイル › xml 形式でコレクションをエクスポート」、Traktor はフォルダーの collection.nml、Serato は _Serato_ › Subcrates にあります。", "tag": "対応する形式：.xml・.nml・.crate", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべての M3U8、キューつきの rekordbox XML、ライブラリの Excel を保存。", "proTitle": "Cratepeek 完全版", "proBody": "完全版でできること：すべての M3U8、キューつきの rekordbox XML、ライブラリの Excel を保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'cratepeek', name: 'Cratepeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
