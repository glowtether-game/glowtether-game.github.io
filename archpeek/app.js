import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
const T = {
  en: { drop: 'Drop Safari web archives (.webarchive) here', sub: 'Open Safari .webarchive files on Windows: read the saved page, see every picture and file inside, and save it as one normal HTML file that any browser opens.', hint: 'Safari on Mac: File › Save As › Web Archive. Several archives can be opened at once.', tag: 'Scripts in the archive are never run. The page is shown with pictures and styles from the archive only.', page: 'Page', pages: 'Pages', res: 'Files inside', size: 'Total size', frames: 'Frames', kinds: 'Kinds of files', url: 'Original address', one: 'This page as one HTML file (.html)', oneSub: 'Pictures and styles inside the file; opens in any browser', all: 'Every archive as HTML files (.zip)', title: 'Title', file: 'File',
    freeNote: 'Free version: read every archive and save one page or file at a time. The full version converts every open archive at once and saves every file inside.', proTitle: 'Archpeek full version', proBody: 'Convert every open .webarchive to a single HTML file at once, and save every picture and file inside them.' },
  ja: { drop: 'Safari の Web アーカイブ（.webarchive）をここにドラッグ', sub: 'Safari の .webarchive を Windows で開き、保存したページを読み、中の画像やファイルを確かめ、どのブラウザーでも開ける 1 つの普通の HTML ファイルとして保存できます。', hint: 'Mac の Safari：ファイル › 別名で保存 › Web アーカイブ。複数のアーカイブをまとめて開けます。', tag: 'アーカイブの中のスクリプトは動かしません。ページはアーカイブの中の画像とスタイルだけで表示します。', page: 'ページ', pages: 'ページ', res: '中のファイル', size: '合計の大きさ', frames: 'フレーム', kinds: 'ファイルの種類', url: '元のアドレス', one: 'このページを 1 つの HTML ファイルで（.html）', oneSub: '画像とスタイルをファイルの中に入れ、どのブラウザーでも開けます', all: 'すべてのアーカイブを HTML ファイルで（.zip）', title: 'タイトル', file: 'ファイル',
    freeNote: '無料版では、すべてのアーカイブを読み、ページやファイルを 1 つずつ保存できます。完全版では、開いたすべてのアーカイブをまとめて変換し、中のファイルもすべて保存できます。', proTitle: 'Archpeek 完全版', proBody: '開いたすべての .webarchive をまとめて 1 つずつの HTML ファイルに変換し、中の画像やファイルもすべて保存できます。' },
};
startApp({ key: 'archpeek', name: 'Archpeek', version: '1.0.0', storeId: '9N005P18FWZF', live: false, T,
  async parse(list, { t, fmtSize }) {
    const as = await parse(list); if (!as) return null;
    const name = (a) => a.file.replace(/\.webarchive$/i, '') + '.html';
    const allAct = [t('all'), '', (c) => c.zipSave('web archives as HTML.zip', as.map((a) => [name(a), a.html])), true];
    return { title: as.map((a) => a.title).join(', '), sections: [
      { kind: 'items', title: t('pages'), items: as.map((a) => ({ title: a.title, sub: a.url, meta: [[t('url'), a.url], [t('file'), a.file], [t('res'), a.resources.length], [t('size'), fmtSize(a.bytes)]], html: a.html, files: [{ name: name(a), data: new TextEncoder().encode(a.html), type: 'text/html' }], file: a.file.replace(/\.webarchive$/i, '') })), actions: [allAct] },
      { kind: 'files', title: t('res'), files: as.flatMap((a) => a.resources.map((r) => ({ ...r, name: (as.length > 1 ? a.file.replace(/\.webarchive$/i, '') + '/' : '') + r.name }))) },
      { kind: 'overview', title: t('overview'), tiles: as.flatMap((a) => [[a.title, a.file], [t('res'), a.resources.length], [t('size'), fmtSize(a.bytes)], [t('frames'), a.frames]]), lists: [{ title: t('kinds'), rows: as[0].kinds }], actions: [allAct] },
    ] };
  } });
