import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop colour palettes here (.ase, .aco, .gpl, .swatches)", "sub": "See what is in a palette file and convert between Adobe, Photoshop, GIMP and CSS. Everything stays on this PC.", "hint": "Palettes from Adobe apps, Affinity, GIMP, Krita, Procreate, Lospec and CSS files.", "tag": "Opens .ase, .aco, .act, .gpl, .swatches, .pal, .hex files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can convert to ASE, ACO, GPL and CSS, and save every palette at once.", "proTitle": "Swatchpeek full version", "proBody": "With the full version you can convert to ASE, ACO, GPL and CSS, and save every palette at once."},
  ja: {"drop": "カラーパレットをここにドラッグ（.ase・.aco・.gpl・.swatches）", "sub": "パレットの中の色を見て、Adobe・Photoshop・GIMP・CSS の間で変換します。すべてこの PC の中で動きます。", "hint": "Adobe・Affinity・GIMP・Krita・Procreate・Lospec・CSS のパレットを開けます。", "tag": "対応する形式：.ase・.aco・.act・.gpl・.swatches・.pal・.hex", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：ASE・ACO・GPL・CSS への変換と、すべてのパレットの一括保存。", "proTitle": "Swatchpeek 完全版", "proBody": "完全版でできること：ASE・ACO・GPL・CSS への変換と、すべてのパレットの一括保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'swatchpeek', name: 'Swatchpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
