import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your MyAnimeList export here (.xml or .xml.gz)", "sub": "See your anime and manga list as statistics: days watched, scores, what is nearly finished, and move it to another site. Everything stays on this PC.", "hint": "myanimelist.net/panel.php?go=export. Kitsu and AniList tools write the same format.", "tag": "Opens .xml, .gz files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save both lists for Excel and an import file for other sites.", "proTitle": "Animelog full version", "proBody": "With the full version you can save both lists for Excel and an import file for other sites."},
  ja: {"drop": "MyAnimeList の書き出しをここにドラッグ（.xml・.xml.gz）", "sub": "アニメと漫画のリストを集計で。見た日数・評価・あと少しの作品が分かり、別のサイトへも移せます。すべてこの PC の中で動きます。", "hint": "myanimelist.net の「Export」で保存できます。Kitsu や AniList の道具も同じ形で書き出せます。", "tag": "対応する形式：.xml・.gz", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：両方のリストの Excel と、別のサイト用の取り込みファイルを保存。", "proTitle": "Animelog 完全版", "proBody": "完全版でできること：両方のリストの Excel と、別のサイト用の取り込みファイルを保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'animelog', name: 'Animelog', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
