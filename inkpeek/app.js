import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop drawings here (.clip, .kra, .ora)", "sub": "See Clip Studio Paint, Krita and OpenRaster drawings without the programs, with size and layers. Everything stays on this PC.", "hint": "Many files can be opened at once to look for a picture.", "tag": "Opens .clip, .kra, .krz, .ora files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every picture at once and the layer lists for Excel.", "proTitle": "Inkpeek full version", "proBody": "With the full version you can save every picture at once and the layer lists for Excel."},
  ja: {"drop": "絵のファイルをここにドラッグ（.clip・.kra・.ora）", "sub": "ソフトがなくても CLIP STUDIO PAINT・Krita・OpenRaster の絵を見て、大きさとレイヤーも確かめられます。すべてこの PC の中で動きます。", "hint": "多くのファイルを一度に開いて、絵を探せます。", "tag": "対応する形式：.clip・.kra・.krz・.ora", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべての絵の一括保存と、レイヤー一覧の Excel 保存。", "proTitle": "Inkpeek 完全版", "proBody": "完全版でできること：すべての絵の一括保存と、レイヤー一覧の Excel 保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'inkpeek', name: 'Inkpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
