import { unzipSync } from './vendor/fflate.js';
import { startFixer } from './vendor/fixer.js';
import { readHistory, plan, summarize } from './src/snap.js';

const VERSION = '1.0.1';
const T = {
  en: {
    drop: 'Drop your Snapchat “My Data” zip files or folder here', sub: 'Your Memories get their real date and place back, with captions and stickers. Everything happens on this PC.',
    hint: 'At accounts.snapchat.com › My Data, turn on “Export your Memories” and “Export JSON Files”, then download every zip part.',
    tag: 'Snapchat names the files by date and an ID, and the export shows today’s date. Memkeep reads memories_history.json and puts the real date and place back.',
    rPhotos: 'Photos', rVideos: 'Videos', rJson: 'Exact date and time found', rName: 'Day found in the file name', rGeo: 'Place found', rOverlay: 'Captions and stickers (overlays)', rNone: 'No date found (kept as is)',
    optOverlay: 'Put captions and stickers onto the photos', noMedia: 'No Memories were found. Choose the zip files from Snapchat “My Data” with “Export your Memories” turned on.',
    noFiles: 'This download has the list of your Memories (memories_history.json) but not the photos and videos themselves. Request it again with “Export your Memories” turned on.',
    proTitle: 'Memkeep Pro', proBody: 'Put the dates back on every Memory, put captions and stickers onto the photos, sort into Year / Month folders and leave out duplicates.',
  },
  ja: {
    drop: 'Snapchat の「My Data」の zip ファイルかフォルダーをここにドラッグ', sub: '思い出に本当の日付と場所が戻り、文字やスタンプも写真に重ねられます。すべてこの PC の中で処理します。',
    hint: 'accounts.snapchat.com › My Data で「Export your Memories」と「Export JSON Files」をオンにして、すべての zip をダウンロードしてください。',
    tag: 'Snapchat の書き出しは、ファイル名が日付と ID だけで、日付も今日になります。Memkeep は memories_history.json を読んで、本当の日付と場所を戻します。',
    rPhotos: '写真', rVideos: '動画', rJson: '日時が正確に分かった', rName: 'ファイル名から日が分かった', rGeo: '場所が分かった', rOverlay: '文字やスタンプ（重ね絵）', rNone: '日付が分からない（そのまま残します）',
    optOverlay: '文字やスタンプを写真に重ねる', noMedia: '思い出が見つかりませんでした。「Export your Memories」をオンにした Snapchat の My Data の zip を選んでください。',
    noFiles: 'このダウンロードには思い出の一覧（memories_history.json）だけがあり、写真や動画そのものが入っていません。「Export your Memories」をオンにして、もう一度リクエストしてください。',
    proTitle: 'Memkeep Pro', proBody: 'すべての思い出の日付を戻し、文字やスタンプを写真に重ね、年／月のフォルダー分けと重複の除外ができます。',
  },
};

async function compose(mainBytes, overlayBytes) {
  const a = await createImageBitmap(new Blob([mainBytes], { type: 'image/jpeg' }));
  const b = await createImageBitmap(new Blob([overlayBytes], { type: 'image/png' }));
  const c = new OffscreenCanvas(a.width, a.height); const g = c.getContext('2d');
  g.drawImage(a, 0, 0); g.drawImage(b, 0, 0, a.width, a.height);
  const blob = await c.convertToBlob({ type: 'image/jpeg', quality: 0.93 });
  return new Uint8Array(await blob.arrayBuffer());
}

startFixer({
  key: 'memkeep', storeId: '9MW1KQDGKZJ5', name: 'Memkeep', sku: 'memkeep_pro', version: VERSION, live: false, freeLimit: 100, T,
  wantSide: (n) => /memories_history\.json$/i.test(n) || /-overlay\.png$/i.test(n) || /(^|\/)memories\/[^/]+\.zip$/i.test(n),
  extraOptions: [{ id: 'optOverlay', label: 'optOverlay', pro: true, checked: false }],
  analyze(entries, side, t) {
    let history = { byMid: new Map(), all: [] };
    for (const [p, u] of side) if (/memories_history\.json$/i.test(p)) { try { history = readHistory(JSON.parse(new TextDecoder().decode(u))); } catch (e) {} }
    // Memories that come as small zips (main + overlay) are opened here
    const extra = [];
    for (const e of entries) if (/(^|\/)memories\/[^/]+\.zip$/i.test(e.path) && side.has(e.path)) {
      try { for (const [n, u] of Object.entries(unzipSync(side.get(e.path)))) { const p = e.path.replace(/\.zip$/i, '') + '/' + n.split('/').pop(); extra.push({ path: p, size: u.length, src: e.src, inline: u }); if (/-overlay\.png$/i.test(n)) side.set(p, u); } } catch (x) {}
    }
    const items = plan([...entries.filter((e) => !/\.zip$/i.test(e.path)), ...extra], history);
    if (!items.length) return { error: history.all.length ? t('noFiles') : t('noMedia') };
    const s = summarize(items);
    return { items, rows: [[t('rPhotos'), s.photos], [t('rVideos'), s.videos], [t('rJson'), s.json], [t('rName'), s.name], [t('rGeo'), s.geo], [t('rOverlay'), s.overlays], [t('rNone'), s.none]] };
  },
  async process(it, bytes, opts, side, allowed) {
    if (!opts.optOverlay || !allowed) return bytes;
    if (it.part === 'overlay' && it.overlayOf && /\.jpe?g$/i.test(it.overlayOf)) return null; // merged into its photo
    if (it.part === 'main' && it.overlay && /\.jpe?g$/i.test(it.path) && side.has(it.overlay)) { try { return await compose(bytes, side.get(it.overlay)); } catch (e) { return bytes; } }
    return bytes;
  },
  outName: (it) => { const d = it.date; const p = (n) => String(n).padStart(2, '0'); const ext = (it.path.match(/\.[^.]+$/) || [''])[0].toLowerCase(); return d ? `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}.${p(d.getMinutes())}.${p(d.getSeconds())}${it.part === 'overlay' ? ' overlay' : ''}${ext}` : it.path.split('/').pop(); },
});
