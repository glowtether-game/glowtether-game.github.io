import { startApp } from './vendor/engine.js';
import { parse, toIco } from './src/parse.js';
const T = {
  en: { drop: 'Drop Mac icon files (.icns) here', sub: 'Open Mac .icns icons on Windows: see every size inside, save them as PNG, and turn them into a Windows .ico.', hint: 'Icons are inside Mac apps (Contents/Resources) and in many design kits.', tag: 'Older icon formats are decoded on this PC. JPEG 2000 entries are listed only.', icons: 'Icon files', images: 'Sizes inside', size: 'Size', px: 'Pixels', format: 'Format', type: 'Entry', ico: 'Windows icon (.ico)', icoSub: 'Every size up to 256 × 256 in one .ico', allPng: 'Every size as PNG (.zip)', file: 'File',
    freeNote: 'Free version: see every size and save one PNG at a time. The full version saves every size at once and makes Windows .ico files.', proTitle: 'Icnspeek full version', proBody: 'Save every size of every open icon as PNG at once, and turn each icon into a Windows .ico file.' },
  ja: { drop: 'Mac のアイコン（.icns）をここにドラッグ', sub: 'Mac の .icns アイコンを Windows で開き、中のすべての大きさを見て PNG で保存し、Windows の .ico にできます。', hint: 'アイコンは Mac のアプリの中（Contents/Resources）や、多くのデザイン素材に入っています。', tag: '古い形式のアイコンはこの PC の中で読み解きます。JPEG 2000 の画像は一覧に出すだけです。', icons: 'アイコンのファイル', images: '中の大きさ', size: '大きさ', px: 'ピクセル', format: '形式', type: '項目', ico: 'Windows のアイコン（.ico）', icoSub: '256 × 256 までのすべての大きさを 1 つの .ico に', allPng: 'すべての大きさを PNG で（.zip）', file: 'ファイル',
    freeNote: '無料版では、すべての大きさを見て、PNG を 1 つずつ保存できます。完全版では、すべての大きさをまとめて保存し、Windows の .ico を作れます。', proTitle: 'Icnspeek 完全版', proBody: '開いたすべてのアイコンのすべての大きさをまとめて PNG で保存し、それぞれを Windows の .ico にできます。' },
};
startApp({ key: 'icnspeek', name: 'Icnspeek', version: '1.0.0', T,
  async parse(list, { t }) {
    const is = await parse(list); if (!is) return null;
    const stem = (f) => f.file.replace(/\.icns$/i, '');
    const acts = [[t('ico'), t('icoSub'), (c) => { if (is.length === 1) c.save(stem(is[0]) + '.ico', toIco(is[0].images), 'image/x-icon'); else c.zipSave('icons.zip', is.map((f) => [stem(f) + '.ico', toIco(f.images)])); }, true], [t('allPng'), '', (c) => c.zipSave('icon sizes.zip', is.flatMap((f) => f.images.filter((im) => im.png).map((im) => [`${stem(f)}/${stem(f)}_${im.label.replace('×', 'x').replace('@', '@')}.png`, im.png]))), true]];
    return { title: is.map((f) => f.file).join(', '), sections: [
      { kind: 'files', title: t('images'), files: is.flatMap((f) => f.images.map((im) => ({ name: `${is.length > 1 ? stem(f) + '/' : ''}${stem(f)}_${im.label.replace('×', 'x')}.png`, size: im.png ? im.png.length : 0, type: im.png ? 'image/png' : 'image/jp2', data: im.png || new Uint8Array(), note: im.format }))) , actions: acts },
      { kind: 'table', title: t('icons'), cols: [{ k: 'file', label: t('file') }, { k: 'label', label: t('size') }, { k: 'px', label: t('px'), num: true }, { k: 'format', label: t('format') }, { k: 'type', label: t('type') }], rows: is.flatMap((f) => f.images.map((im) => ({ ...im, file: f.file }))), actions: acts },
    ] };
  } });
