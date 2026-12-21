// The common shell of the notes apps (Keepout, Enexpeek): start screen, Pro, and the notes viewer.
import { filesFromDrop, filesFromInput } from './zipout.js';
import { makePro } from './pro.js';
import { makeNudge } from './nudge.js';
import { showMore } from './more.js';
import { LANG, makeT, $, el, showPro, withPro, dropZone } from './appkit.js';
import { mountNotes, NOTES_TEXT } from './notes.js';

export const NOTES_SHELL = {
  en: { reading: 'Reading… {n}', err: 'Something went wrong: {m}', privacy: 'Privacy', back: '← Open another' },
  ja: { reading: '読み込み中… {n}', err: '問題が起きました：{m}', privacy: 'プライバシー', back: '← 別のファイルを開く' },
};

export function startNotesApp({ key, name, sku, version, live = false, storeId = '', T, parse, colors, imgFor, freeExport = 10, folderOf, print = false, extra = [] }) {
  for (const l of Object.keys(NOTES_TEXT)) T[l] = { ...NOTES_TEXT[l], ...NOTES_SHELL[l], ...(T[l] || {}) };
  withPro(T, name);
  const t = makeT(T);
  const pro = makePro({ sku, storeId, key: key + '-pro', live });
  const nudge = makeNudge({ app: name, storeId, key, lang: LANG, where: () => pro.where(), listed: !!live });
  $('ver').textContent = 'v' + version;
  let viewer = null;
  const show = (id) => { $('start').hidden = id !== 'start'; $('busy').hidden = id !== 'busy'; $('viewer').hidden = id !== 'viewer'; $('main').hidden = id === 'viewer'; $('foot').hidden = id === 'viewer'; $('backBtn').hidden = id !== 'viewer'; };
  const busy = (m, p) => { show('busy'); $('busyText').textContent = m; $('bar').hidden = p === undefined; $('bar').value = p || 0; };
  const alertBox = (m) => { $('msg').textContent = m || ''; $('msg').hidden = !m; };
  const isPro = () => !pro.live() || pro.has();
  const needPro = (fn) => { if (!isPro()) { showPro(pro, t, () => { viewer && viewer.refresh(); fn(); }); return true; } return false; };

  async function open(list) {
    alertBox(''); if (!list.length) return;
    busy(t('reading', { n: '' }));
    let notes;
    try { notes = await parse(list, (m, p) => busy(m, p), t); } catch (e) { show('start'); alertBox(e.userMessage || t('err', { m: e.message || String(e) })); return; }
    if (!notes.length) { show('start'); alertBox(t('none')); return; }
    $('docname').textContent = t('nNotes', { n: notes.length.toLocaleString() });
    show('viewer');
    viewer = mountNotes($('viewer'), notes, { t, lang: LANG, isPro, needPro, freeExport, appName: name, colors, imgFor, folderOf, print, extra: typeof extra === 'function' ? extra(t) : extra, onSaved: () => nudge.success() });
    nudge.success();
  }
  $('fileBtn').onclick = () => $('fileIn').click();
  if ($('dirBtn')) $('dirBtn').onclick = () => $('dirIn').click();
  for (const i of ['fileIn', 'dirIn']) if ($(i)) $(i).onchange = (e) => { open(filesFromInput(e.target.files)); e.target.value = ''; };
  $('backBtn').onclick = () => { $('viewer').replaceChildren(); viewer = null; $('docname').textContent = ''; show('start'); };
  dropZone(open, filesFromDrop);
  Promise.resolve(pro.init()).catch(() => {}).finally(() => nudge.webNote());
  showMore({ from: key, lang: LANG, where: () => pro.where() });
  window['__' + key] = { open, pro };
  show('start');
  return { t, pro };
}
