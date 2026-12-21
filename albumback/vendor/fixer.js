// The common engine of the "put the dates back" apps (Backdate, Memkeep): read zip files or a folder,
// match media with their dates, show a report, then write a new zip where every file keeps its date.
import { Unzip, UnzipInflate } from './fflate.js';
import { ZipOut, pickOutputFolder, filesFromDrop, filesFromInput, sha256, exifDate, ym, toBin, fromBin } from './zipout.js';
import { makePro } from './pro.js';
import { makeNudge } from './nudge.js';
import { showMore } from './more.js';
import { LANG, makeT, $, el, showPro, withPro, dropZone } from './appkit.js';

export const FIXER_TEXT = {
  en: {
    chooseFile: 'Choose zip files', chooseFolder: 'Choose a folder', scanning: 'Reading… {n} files', planning: 'Matching photos with their dates…',
    report: 'What we found', start: 'Put the dates back', working: 'Working… {i} of {n}', done: 'Done', again: 'Start over',
    doneText: 'Saved {files}. Open the zip with Windows (right-click › Extract All). The photos and videos keep their dates.', savedTo: 'Saved in the folder you chose.', downloaded: 'Saved to your Downloads folder.',
    optLayout: 'Folders', optKeep: 'Keep the folders as they are', optYm: 'Sort into Year / Month folders', optDup: 'Leave out duplicate copies', optExif: 'Write the date into JPEG photos (EXIF)', optGeo: 'Write the place into JPEG photos when it is known',
    freeNote: 'Free version: dates are put back on the first {n} files. The rest are copied unchanged. The full version does every file and unlocks the marked options.',
    err: 'Something went wrong: {m}', privacy: 'Privacy', back: '← Open another',
  },
  ja: {
    chooseFile: 'zip ファイルを選ぶ', chooseFolder: 'フォルダーを選ぶ', scanning: '読み込み中… {n} 件', planning: '写真と日付を照らし合わせています…',
    report: '見つかったもの', start: '日付を戻す', working: '処理中… {n} 件中 {i} 件', done: '完了', again: '最初から',
    doneText: '{files} を保存しました。Windows で zip を開いてください（右クリック ›「すべて展開」）。写真と動画は撮影日のまま展開されます。', savedTo: '選んだフォルダーに保存しました。', downloaded: 'ダウンロードフォルダーに保存しました。',
    optLayout: 'フォルダー', optKeep: 'フォルダーはそのまま', optYm: '年／月のフォルダーに分ける', optDup: '重複を入れない', optExif: 'JPEG 写真に撮影日を書き込む（EXIF）', optGeo: '場所が分かるときは JPEG 写真に場所も書き込む',
    freeNote: '無料版では、最初の {n} 件の日付を戻します。残りはそのまま入ります。完全版ではすべての日付を戻し、印のついた設定も使えます。',
    err: '問題が起きました：{m}', privacy: 'プライバシー', back: '← 別のファイルを開く',
  },
};

async function eachZipEntry(file, want, onEntry) {
  const uz = new Unzip(); uz.register(UnzipInflate);
  const done = [];
  uz.onfile = (f) => {
    if (!want(f.name)) { done.push([{ name: f.name, size: f.originalSize ?? f.size ?? 0 }, null]); return; }
    const parts = []; let len = 0;
    f.ondata = (err, d, fin) => { if (err) throw err; parts.push(d); len += d.length; if (fin) { const u = new Uint8Array(len); let o = 0; for (const p of parts) { u.set(p, o); o += p.length; } done.push([{ name: f.name, size: len }, u]); } };
    f.start();
  };
  const r = file.stream().getReader();
  for (;;) {
    const { value, done: end } = await r.read();
    uz.push(value || new Uint8Array(0), !!end);
    while (done.length) { const [e, u] = done.shift(); await onEntry(e, u); }
    if (end) break;
  }
}

function deg(v) { const a = Math.abs(v), d = Math.floor(a), m = Math.floor((a - d) * 60), s = Math.round(((a - d) * 60 - m) * 60 * 100); return [[d, 1], [m, 1], [s, 100]]; }
export function writeJpegExif(bytes, date, geo) {
  const P = window.piexif;
  let bin = toBin(bytes), ex;
  try { ex = P.load(bin); } catch (e) { ex = { '0th': {}, Exif: {}, GPS: {}, '1st': {}, thumbnail: null }; }
  ex.Exif = ex.Exif || {}; ex.GPS = ex.GPS || {}; ex['0th'] = ex['0th'] || {};
  let changed = false;
  if (date) { const s = exifDate(date); if (ex.Exif[P.ExifIFD.DateTimeOriginal] !== s) { ex.Exif[P.ExifIFD.DateTimeOriginal] = s; ex.Exif[P.ExifIFD.DateTimeDigitized] = s; ex['0th'][P.ImageIFD.DateTime] = s; changed = true; } }
  if (geo && isFinite(geo.lat) && isFinite(geo.lon) && (geo.lat || geo.lon) && !ex.GPS[P.GPSIFD.GPSLatitude]) {
    ex.GPS[P.GPSIFD.GPSLatitudeRef] = geo.lat >= 0 ? 'N' : 'S'; ex.GPS[P.GPSIFD.GPSLatitude] = deg(geo.lat);
    ex.GPS[P.GPSIFD.GPSLongitudeRef] = geo.lon >= 0 ? 'E' : 'W'; ex.GPS[P.GPSIFD.GPSLongitude] = deg(geo.lon);
    changed = true;
  }
  if (!changed) return bytes;
  try { return fromBin(P.insert(P.dump(ex), bin)); } catch (e) { return bytes; }
}

/**
 * cfg: { key, name, sku, version, live, freeLimit, T, wantSide(name) -> bool (read and keep this entry's bytes),
 *        analyze(entries, side: Map(path -> Uint8Array)) -> { items, rows: [[label, value]], note? , error? },
 *        process?(item, bytes, opts, side) -> Promise<Uint8Array>, extraOptions?: [{ id, label, pro, checked }], outName(item, opts),
 *        placesOf?(item, opts) -> { main: folder prefix or null, extra: [folder prefixes for copies] }, noGeo?: true }
 */
export function startFixer(cfg) {
  const T = cfg.T; for (const l of Object.keys(FIXER_TEXT)) T[l] = { ...FIXER_TEXT[l], ...(T[l] || {}) };
  withPro(T, cfg.name);
  const t = makeT(T);
  const pro = makePro({ sku: cfg.sku, storeId: cfg.storeId || '', key: cfg.key + '-pro', live: !!cfg.live });
  const nudge = makeNudge({ app: cfg.name, storeId: cfg.storeId || '', key: cfg.key, lang: LANG, where: () => pro.where(), listed: !!cfg.live });
  $('ver').textContent = 'v' + cfg.version;
  let sources = [], items = [], side = new Map(), rows = [];

  const show = (id) => { for (const s of ['start', 'busy', 'report', 'finish']) $(s).hidden = s !== id; $('backBtn').hidden = id === 'start' || id === 'busy'; };
  const busy = (m) => { show('busy'); $('busyText').textContent = m; };
  const alertBox = (m) => { $('msg').textContent = m || ''; $('msg').hidden = !m; };
  const opt = (id) => $(id) && $(id).checked;

  async function scan(list) {
    sources = []; side = new Map(); items = [];
    for (const s of list) sources.push(/\.zip$/i.test(s.path) ? { kind: 'zip', file: s.file } : { kind: 'file', file: s.file, path: s.path });
    const entries = []; let n = 0;
    for (const s of sources) {
      if (s.kind === 'zip') {
        await eachZipEntry(s.file, (nm) => cfg.wantSide(nm), async (e, u) => {
          if (++n % 200 === 0) busy(t('scanning', { n }));
          if (u) side.set(e.name, u);
          if (!e.name.endsWith('/')) entries.push({ path: e.name, size: e.size, src: s });
        });
      } else {
        if (++n % 200 === 0) busy(t('scanning', { n }));
        if (cfg.wantSide(s.path)) side.set(s.path, new Uint8Array(await s.file.arrayBuffer()));
        entries.push({ path: s.path, size: s.file.size, src: s });
      }
    }
    busy(t('planning'));
    const r = cfg.analyze(entries, side, t);
    if (r.error) { show('start'); alertBox(r.error); return; }
    items = r.items; rows = r.rows;
    renderReport(r.note);
  }

  function renderReport(note) {
    alertBox('');
    const freeNote = el('p', { class: 'note', hidden: !(pro.live() && !pro.has()) }, t('freeNote', { n: cfg.freeLimit }));
    const badge = () => (pro.live() && !pro.has() ? el('span', { class: 'badge' }, t('fullBadge')) : null);
    const chk = (id, label, checked, isPro) => { const i = el('input', { type: 'checkbox', id }); i.checked = !!checked; if (isPro) i.addEventListener('change', () => { if (i.checked && !pro.has()) { i.checked = false; showPro(pro, t, () => { i.checked = true; renderReport(note); }); } }); return el('label', {}, i, ' ', el('span', {}, label), ' ', isPro ? badge() : null); };
    const keep = el('input', { type: 'radio', name: 'layout' }); keep.checked = true;
    const ymR = el('input', { type: 'radio', name: 'layout', id: 'optYm' });
    ymR.addEventListener('change', () => { if (ymR.checked && !pro.has()) { keep.checked = true; showPro(pro, t, () => { ymR.checked = true; renderReport(note); }); } });
    $('report').replaceChildren(
      el('h2', {}, t('report')),
      el('ul', { class: 'stats' }, ...rows.map(([k, v]) => el('li', {}, el('b', {}, Number(v).toLocaleString()), el('span', {}, k)))),
      note ? el('p', { class: 'note' }, note) : '',
      el('fieldset', {}, el('legend', {}, t('optLayout')), el('label', {}, keep, ' ', t('optKeep')), el('label', {}, ymR, ' ', t('optYm'), ' ', badge())),
      chk('optDup', t('optDup'), false, true),
      chk('optExif', t('optExif'), true, false),
      cfg.noGeo ? '' : chk('optGeo', t('optGeo'), true, !!cfg.geoIsPro),
      ...(cfg.extraOptions || []).map((o) => chk(o.id, t(o.label), o.checked, o.pro)),
      freeNote,
      el('div', { class: 'row' }, el('button', { class: 'btn primary big', onclick: run }, t('start'))));
    show('report');
  }

  async function run() {
    const opts = { ym: opt('optYm'), dup: opt('optDup'), exif: opt('optExif'), geo: opt('optGeo') };
    for (const o of cfg.extraOptions || []) opts[o.id] = opt(o.id);
    const needs = opts.ym || opts.dup || (cfg.extraOptions || []).some((o) => o.pro && opts[o.id]);
    if (needs && !pro.has()) { showPro(pro, t, () => run()); return; }
    let dir = null;
    try { dir = await pickOutputFolder(); } catch (e) { return; }
    const out = new ZipOut(cfg.name + ' ' + new Date().toISOString().slice(0, 10), dir);
    const want = new Map(items.filter((it) => !it.inline).map((it) => [it.src.kind === 'zip' ? it.src.file.name + '\u0000' + it.path : it.path, it]));
    const hashes = new Set(), names = new Set(); let i = 0, fixed = 0; const N = items.length;
    const handle = async (it, bytes) => {
      i++; if (i % 10 === 0 || i === N) { $('busyText').textContent = t('working', { i: i.toLocaleString(), n: N.toLocaleString() }); $('bar').value = i / N; }
      if (opts.dup) { const h = await sha256(bytes); if (hashes.has(h)) return; hashes.add(h); }
      const allowed = pro.has() || fixed < cfg.freeLimit;
      const date = allowed ? it.date : null;
      if (date) fixed++;
      if (cfg.process) { bytes = await cfg.process(it, bytes, opts, side, allowed); if (bytes === null) return; }
      if (date && /\.jpe?g$/i.test(it.outPath || it.path) && (opts.exif || opts.geo)) bytes = writeJpegExif(bytes, opts.exif ? date : null, opts.geo && (!cfg.geoIsPro || pro.has()) ? it.geo : null);
      const base = cfg.outName ? cfg.outName(it) : (it.outPath || it.path).split('/').pop();
      const src = it.outPath || it.path, dirOf = src.includes('/') ? src.slice(0, src.lastIndexOf('/') + 1) : '';
      const place = cfg.placesOf ? cfg.placesOf(it, opts) : { main: null, extra: [] };
      let path = place.main ? place.main + base : opts.ym ? (it.date ? ym(it.date) : 'No date') + '/' + base : cfg.outName ? dirOf + base : src;
      if (names.has(path.toLowerCase())) { const ext = (path.match(/(\.[^./]+)$/) || [''])[0], st = path.slice(0, path.length - ext.length); let k = 2; while (names.has(`${st} (${k})${ext}`.toLowerCase())) k++; path = `${st} (${k})${ext}`; }
      names.add(path.toLowerCase());
      await out.add(path, bytes, date || undefined);
      for (const pre of place.extra) {
        let p = pre + base;
        if (names.has(p.toLowerCase())) { const ext = (p.match(/(\.[^./]+)$/) || [''])[0], st = p.slice(0, p.length - ext.length); let k = 2; while (names.has(`${st} (${k})${ext}`.toLowerCase())) k++; p = `${st} (${k})${ext}`; }
        names.add(p.toLowerCase()); await out.add(p, bytes, date || undefined);
      }
    };
    busy(t('working', { i: 0, n: N.toLocaleString() })); $('bar').hidden = false; $('bar').value = 0;
    try {
      for (const s of sources) {
        if (s.kind === 'zip') await eachZipEntry(s.file, (nm) => want.has(s.file.name + '\u0000' + nm), async (e, u) => { if (u) await handle(want.get(s.file.name + '\u0000' + e.name), u); });
        else if (want.has(s.path)) await handle(want.get(s.path), new Uint8Array(await s.file.arrayBuffer()));
      }
      for (const it of items) if (it.inline) await handle(it, it.inline);
      const files = await out.close();
      $('finish').replaceChildren(el('h2', {}, t('done')), el('p', {}, t('doneText', { files: files.join(', ') }) + ' ' + (dir ? t('savedTo') : t('downloaded'))), el('div', { class: 'row' }, el('button', { class: 'btn', onclick: () => { items = []; sources = []; show('start'); } }, t('again'))));
      show('finish'); nudge.success();
    } catch (e) { show('report'); alertBox(t('err', { m: e.message || String(e) })); }
    $('bar').hidden = true;
  }

  async function go(list) { if (!list.length) return; busy(t('scanning', { n: 0 })); try { await scan(list); } catch (e) { show('start'); alertBox(t('err', { m: e.message || String(e) })); } }
  $('fileBtn').onclick = () => $('fileIn').click();
  if ($('dirBtn')) $('dirBtn').onclick = () => $('dirIn').click();
  for (const i of ['fileIn', 'dirIn']) if ($(i)) $(i).onchange = (e) => { go(filesFromInput(e.target.files)); e.target.value = ''; };
  $('backBtn').onclick = () => { items = []; sources = []; alertBox(''); show('start'); };
  dropZone(go, filesFromDrop);
  Promise.resolve(pro.init()).catch(() => {}).finally(() => nudge.webNote());
  showMore({ from: cfg.key, lang: LANG, where: () => pro.where() });
  window['__' + cfg.key] = { go, run, pro, get items() { return items; } };
  show('start');
  return { t, pro };
}
