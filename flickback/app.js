import { startFixer } from './vendor/fixer.js';
import { toBin, fromBin, ym } from './vendor/zipout.js';
import { plan, summarize, titleName, safeFolder, xpBytes, albumsCsv } from './src/flickr.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop all the zip files of your Flickr data download here', sub: 'Photos get their real date, title and albums back. Everything happens on this PC. Nothing is uploaded.',
    hint: 'On Flickr: your avatar › Settings › Your Flickr Data › Request my Flickr data. Flickr emails you links to several zip files: download all of them (the photos and the one with your account data) and choose them together.',
    tag: 'The photos come in “data-download” zips; their dates, titles and albums are in the account zip (photo_….json, albums.json). Both are needed.',
    rPhotos: 'Photos', rVideos: 'Videos', rDated: 'Date found', rGeo: 'Place found', rTitled: 'With a title', rAlbum: 'In an album', rNone: 'No facts found (kept as is)',
    noMedia: 'No photos or videos were found. Choose every zip file of your Flickr download, or the folder after extracting them.',
    noJson: 'The account zip with photo_….json and albums.json was not found, so dates and albums can’t be put back. Choose it together with the photo zips.',
    optAlbums: 'Put photos into album folders (and save Albums.csv)', optTitle: 'Write title, description and tags into JPEG photos (shown by Windows)', optNames: 'Name files by their Flickr titles',
    noteAlbums: '{n} albums. A photo that is in several albums goes into the folder of its first album; Albums.csv lists every album of every photo.',
    proTitle: 'Flickback full version', proBody: 'Put the dates back on every photo, sort into album or Year / Month folders, write titles, descriptions, tags and places into the photos, name files by their titles and leave out duplicates.',
  },
  ja: {
    drop: 'Flickr のデータのダウンロード（zip ファイル）をすべてここにドラッグ', sub: '写真に本当の日付・タイトル・アルバムが戻ります。すべてこの PC の中で処理し、アップロードはしません。',
    hint: 'Flickr で：アイコン › 設定 › Your Flickr Data › Request my Flickr data。いくつかの zip のリンクがメールで届くので、すべて（写真の zip とアカウントのデータの zip）ダウンロードして、まとめて選んでください。',
    tag: '写真は「data-download」の zip に、日付・タイトル・アルバムはアカウントの zip（photo_….json・albums.json）に入っています。両方が必要です。',
    rPhotos: '写真', rVideos: '動画', rDated: '日付が分かった', rGeo: '場所が分かった', rTitled: 'タイトルあり', rAlbum: 'アルバムに入っている', rNone: '情報が見つからない（そのまま残します）',
    noMedia: '写真や動画が見つかりませんでした。Flickr のダウンロードの zip をすべて選ぶか、展開したフォルダーを選んでください。',
    noJson: 'photo_….json と albums.json の入ったアカウントの zip が見つからないため、日付とアルバムを戻せません。写真の zip と一緒に選んでください。',
    optAlbums: 'アルバムごとのフォルダーに分ける（Albums.csv も保存）', optTitle: 'JPEG 写真にタイトル・説明・タグを書き込む（Windows で表示されます）', optNames: 'ファイル名を Flickr のタイトルにする',
    noteAlbums: 'アルバムは {n} 個。複数のアルバムに入っている写真は、最初のアルバムのフォルダーに入れます。Albums.csv に、写真ごとのすべてのアルバムを書き出します。',
    proTitle: 'Flickback 完全版', proBody: 'すべての写真の日付を戻し、アルバムや年／月のフォルダーに分け、タイトル・説明・タグ・場所を写真に書き込み、ファイル名をタイトルにし、重複を除けます。',
  },
};

function writeTexts(bytes, meta) {
  const P = window.piexif; const bin = toBin(bytes); let ex;
  try { ex = P.load(bin); } catch (e) { ex = { '0th': {}, Exif: {}, GPS: {}, '1st': {}, thumbnail: null }; }
  ex['0th'] = ex['0th'] || {};
  if (meta.title) ex['0th'][P.ImageIFD.XPTitle] = xpBytes(meta.title);
  if (meta.description) ex['0th'][P.ImageIFD.XPComment] = xpBytes(meta.description);
  if (meta.tags.length) ex['0th'][P.ImageIFD.XPKeywords] = xpBytes(meta.tags.join(';'));
  const desc = meta.description || meta.title; if (desc && /^[\x20-\x7e]*$/.test(desc)) ex['0th'][P.ImageIFD.ImageDescription] = desc;
  try { return fromBin(P.insert(P.dump(ex), bin)); } catch (e) { return bytes; }
}

let albumCount = 0;
startFixer({
  key: 'flickback', storeId: '', name: 'Flickback', sku: 'flickback_full', version: VERSION, live: false, freeLimit: 100, T, geoIsPro: true,
  wantSide: (n) => /(^|\/)(photo_\d+|albums(_part\d+)?)\.json$/i.test(n),
  extraOptions: [{ id: 'optAlbums', label: 'optAlbums', pro: true, checked: false }, { id: 'optTitle', label: 'optTitle', pro: true, checked: false }, { id: 'optNames', label: 'optNames', pro: true, checked: false }],
  analyze(entries, side, t) {
    const r = plan(entries, side);
    if (!r.items.length) return { error: t('noMedia') };
    if (!r.photoJson) return { error: t('noJson') };
    albumCount = r.albums.length;
    const s = summarize(r.items);
    return { items: r.items, note: albumCount ? t('noteAlbums', { n: albumCount }) : '', rows: [[t('rPhotos'), s.photos], [t('rVideos'), s.videos], [t('rDated'), s.dated], [t('rGeo'), s.geo], [t('rTitled'), s.titled], [t('rAlbum'), s.inAlbum], [t('rNone'), s.noMatch]] };
  },
  async process(it, bytes, opts) { return opts.optTitle && it.meta && /\.jpe?g$/i.test(it.path) ? writeTexts(bytes, it.meta) : bytes; },
  outName: (it, opts) => (opts && opts.optNames ? titleName(it) : it.path.split('/').pop()),
  outPath(it, base, opts) {
    const album = opts.optAlbums ? safeFolder(it.albums[0] || (document.documentElement.lang === 'ja' ? 'アルバムなし' : 'Not in an album')) + '/' : '';
    const when = opts.ym ? (it.date ? ym(it.date) : 'No date') + '/' : '';
    return album + when + base;
  },
  extraFiles(items, opts) {
    if (!opts.optAlbums) return [];
    return [['Albums.csv', new TextEncoder().encode(albumsCsv(items, (it) => (opts.optNames ? titleName(it) : it.path.split('/').pop())))]];
  },
});
