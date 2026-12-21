import { startFixer } from './vendor/fixer.js';
import { mediaInJson, plan, summarize, kindOf } from './src/metaexport.js';

const VERSION = '1.0.1';
const T = {
  en: {
    drop: 'Drop your Instagram or Facebook download (zip files or folder) here', sub: 'Photos and videos get their real date back. Everything happens on this PC. Nothing is uploaded.',
    hint: 'Get it at Accounts Center › Your information and permissions › Download your information. Choose “All available information” and the format JSON (not HTML).',
    tag: 'Works with Instagram, Facebook and Messenger downloads, all parts at once.',
    rPhotos: 'Photos', rVideos: 'Videos', rDated: 'Date found', rGeo: 'Place found', rNone: 'No date found (kept as is)',
    noMedia: 'No photos or videos were found. Choose all the zip files of your download, or the folder after extracting them.',
    htmlOnly: 'This download is in HTML format, which has no dates for the files. Please request it again with the format “JSON”.',
    noJson: 'The date files (.json) were not found next to the photos, so dates can’t be put back. Please include every part of the download, in the JSON format.',
    proTitle: 'Backdate Pro', proBody: 'Put the dates back on every file, write the place into photos, sort into Year / Month folders and leave out duplicates.',
  },
  ja: {
    drop: 'Instagram・Facebook のダウンロード（zip ファイルかフォルダー）をここにドラッグ', sub: '写真と動画に本当の日付が戻ります。すべてこの PC の中で処理し、アップロードはしません。',
    hint: 'アカウントセンター › あなたの情報とアクセス許可 › 個人情報をダウンロード で取得できます。「利用可能なすべての情報」と、形式は JSON（HTML ではなく）を選んでください。',
    tag: 'Instagram・Facebook・Messenger のダウンロードに対応。分かれた zip もまとめて選べます。',
    rPhotos: '写真', rVideos: '動画', rDated: '日付が分かった', rGeo: '場所が分かった', rNone: '日付が分からない（そのまま残します）',
    noMedia: '写真や動画が見つかりませんでした。ダウンロードした zip ファイルをすべて選ぶか、展開したフォルダーを選んでください。',
    htmlOnly: 'このダウンロードは HTML 形式で、ファイルの日付が入っていません。形式を「JSON」にして、もう一度リクエストしてください。',
    noJson: '日付のファイル（.json）が見つからないため、日付を戻せません。JSON 形式で、ダウンロードのすべての部分を選んでください。',
    proTitle: 'Backdate Pro', proBody: 'すべてのファイルの日付を戻し、写真に場所も書き込み、年／月のフォルダー分けと重複の除外ができます。',
  },
};

startFixer({
  key: 'backdate', storeId: '9N1VBHZD6280', name: 'Backdate', sku: 'backdate_pro', version: VERSION, live: false, freeLimit: 100, T, geoIsPro: true,
  wantSide: (n) => /\.json$/i.test(n),
  analyze(entries, side, t) {
    const k = kindOf(entries.map((e) => e.path));
    if (k.htmlOnly) return { error: t('htmlOnly') };
    const td = new TextDecoder(); const found = [];
    for (const [, u] of side) { try { found.push(...mediaInJson(JSON.parse(td.decode(u)))); } catch (e) {} }
    const items = plan(entries, found);
    if (!items.length) return { error: t('noMedia') };
    if (!found.length) return { error: t('noJson') };
    const seen = new Set(); let dups = 0;
    for (const it of items) { const key = it.path.split('/').pop().toLowerCase() + '|' + it.size; if (seen.has(key)) dups++; else seen.add(key); }
    const s = summarize(items, dups);
    return { items, rows: [[t('rPhotos'), s.photos], [t('rVideos'), s.videos], [t('rDated'), s.dated], [t('rGeo'), s.geo], [t('rNone'), s.noDate]] };
  },
});
