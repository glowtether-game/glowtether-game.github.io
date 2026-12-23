import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your iTunes or Apple Music library file here (.xml)", "sub": "Get playlists, play counts and ratings out of iTunes: M3U8 playlists for other players and the whole library for Excel. Everything stays on this PC.", "hint": "iTunes: File › Library › Export Library. Older versions keep “iTunes Music Library.xml” in the iTunes folder.", "tag": "Opens .xml files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every playlist at once as M3U8 and the whole library for Excel.", "proTitle": "Tunelist full version", "proBody": "With the full version you can save every playlist at once as M3U8 and the whole library for Excel."},
  ja: {"drop": "iTunes・Apple Music のライブラリをここにドラッグ（.xml）", "sub": "iTunes からプレイリスト・再生回数・評価を取り出し、ほかのプレーヤー用の M3U8 と、ライブラリ全体の Excel にします。すべてこの PC の中で動きます。", "hint": "iTunes の「ファイル › ライブラリ › ライブラリを書き出し」で保存できます。古い版では iTunes フォルダーに「iTunes Music Library.xml」があります。", "tag": "対応する形式：.xml", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべてのプレイリストの M3U8 と、ライブラリ全体の Excel を保存。", "proTitle": "Tunelist 完全版", "proBody": "完全版でできること：すべてのプレイリストの M3U8 と、ライブラリ全体の Excel を保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'tunelist', name: 'Tunelist', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
