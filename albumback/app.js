import { startFixer } from './vendor/fixer.js';
import { readSide, plan, summarize, placesOf } from './src/icloud.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop your “iCloud Photos Part … of …” zip files or folder here', sub: 'Photos and videos get their real date back, and your albums become folders. Everything happens on this PC. Nothing is uploaded.',
    hint: 'Get the copy at privacy.apple.com › Request a copy of your data › iCloud Photos. Apple sends the zip parts within a few days. Choose all parts at once.',
    tag: 'HEIC photos and videos are copied as they are (only their file date is set); JPEG photos also get the date inside (EXIF).',
    rPhotos: 'Photos', rVideos: 'Videos', rDated: 'Date found', rAlbums: 'In albums', rFav: 'Favourites', rHidden: 'Hidden', rNone: 'No date found (kept as is)',
    noMedia: 'No photos or videos were found. Choose all the “iCloud Photos Part … of …” zip files, or the folder after extracting them.',
    noCsv: 'The “Photo Details.csv” file was not found, so dates can’t be put back. Please choose every part of the iCloud Photos download.',
    optAlbums: 'Album folders (a photo in two albums is put in both)', optFavs: 'Also copy favourites into a “Favourites” folder', optHidden: 'Put hidden and recently deleted photos in their own folders',
    albumsFound: 'Albums found: {a}',
    proTitle: 'Albumback full version', proBody: 'Put the dates back on every file, rebuild your albums as folders, copy favourites, keep hidden and deleted photos apart, sort into Year / Month folders and leave out duplicates.',
  },
  ja: {
    drop: '「iCloud Photos Part … of …」の zip かフォルダーをここにドラッグ', sub: '写真と動画に本当の撮影日を戻し、アルバムをフォルダーにします。すべてこの PC の中で処理し、アップロードはしません。',
    hint: 'privacy.apple.com › データのコピーを請求 › iCloud 写真 で取得できます。数日で zip が届きます。すべての Part をまとめて選んでください。',
    tag: 'HEIC の写真と動画はそのままコピーし、ファイルの日付だけを設定します。JPEG の写真は中の日付（EXIF）も書き込みます。',
    rPhotos: '写真', rVideos: '動画', rDated: '日付が分かった', rAlbums: 'アルバムに入っている', rFav: 'お気に入り', rHidden: '非表示', rNone: '日付が分からない（そのまま残します）',
    noMedia: '写真や動画が見つかりませんでした。「iCloud Photos Part … of …」の zip をすべて選ぶか、展開したフォルダーを選んでください。',
    noCsv: '「Photo Details.csv」が見つからないため、日付を戻せません。iCloud 写真のダウンロードのすべての Part を選んでください。',
    optAlbums: 'アルバムごとのフォルダー（2 つのアルバムに入っている写真は両方に入れます）', optFavs: 'お気に入りを「Favourites」フォルダーにもコピー', optHidden: '非表示と最近削除した写真を別のフォルダーに分ける',
    albumsFound: '見つかったアルバム：{a}',
    proTitle: 'Albumback 完全版', proBody: 'すべてのファイルの日付を戻し、アルバムをフォルダーとして作り直し、お気に入りのコピー、非表示・削除済みの仕分け、年／月のフォルダー分けと重複の除外ができます。',
  },
};

startFixer({
  key: 'albumback', storeId: '', name: 'Albumback', sku: 'albumback_full', version: VERSION, live: false, freeLimit: 100, T, noGeo: true,
  wantSide: (n) => /\.csv$/i.test(n),
  extraOptions: [{ id: 'optAlbums', label: 'optAlbums', pro: true, checked: false }, { id: 'optFavs', label: 'optFavs', pro: true, checked: false }, { id: 'optHidden', label: 'optHidden', pro: true, checked: false }],
  placesOf: (it, o) => placesOf(it, { albums: o.optAlbums, favs: o.optFavs, hiddenDir: o.optHidden }),
  analyze(entries, side, t) {
    const info = readSide(side);
    const items = plan(entries, info);
    if (!items.length) return { error: t('noMedia') };
    if (!info.detailFiles) return { error: t('noCsv') };
    const s = summarize(items);
    return { items, note: info.albumNames.length ? t('albumsFound', { a: info.albumNames.join(', ') }) : '',
      rows: [[t('rPhotos'), s.photos], [t('rVideos'), s.videos], [t('rDated'), s.dated], [t('rAlbums'), s.inAlbums], [t('rFav'), s.favorites], [t('rHidden'), s.hidden], [t('rNone'), s.noDate]] };
  },
});
