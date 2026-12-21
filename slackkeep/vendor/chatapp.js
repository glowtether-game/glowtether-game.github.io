// The common shell of the chat-export apps: start screen, the full version, saving, and the viewer.
// (12/21 copy: optional library.keep(conv) adds a "Keep" button to the viewer.)
// The app gives: name, storeId, sku, texts, parse(list of {file, path}) -> convs, and optional library hooks.
import { ZipOut, pickOutputFolder, filesFromDrop, filesFromInput } from './zipout.js';
import { makePro } from './pro.js';
import { makeNudge } from './nudge.js';
import { showMore } from './more.js';
import { LANG, makeT, $, el, safeName, saveTo, csvBlob, showPro, withPro, dropZone } from './appkit.js';
import { mountChat, CHAT_TEXT, chatHtml, chatTxt, chatCsvRows, stampOf } from './chatview.js';

export function startChatApp({ key, name, storeId, sku, version, live = false, T, I18N = {}, parse, library = null }) {
  for (const l of Object.keys(CHAT_TEXT)) T[l] = { ...CHAT_TEXT[l], ...(T[l] || {}) };
  Object.assign(T, I18N); withPro(T, name);
  const t = makeT(T);
  const pro = makePro({ sku, storeId, key: key + '-pro', live });
  const nudge = makeNudge({ app: name, storeId, key, lang: LANG, where: () => pro.where(), listed: !!live });
  $('ver').textContent = 'v' + version;

  let viewer = null;
  const show = (id) => { $('start').hidden = id !== 'start'; $('busy').hidden = id !== 'busy'; $('viewer').hidden = id !== 'viewer'; $('main').hidden = id === 'viewer'; $('foot').hidden = id === 'viewer'; $('backBtn').hidden = id !== 'viewer'; };
  const busy = (m, p) => { show('busy'); $('busyText').textContent = m; $('bar').hidden = p === undefined; $('bar').value = p || 0; };
  const alertBox = (m) => { $('msg').textContent = m || ''; $('msg').hidden = !m; };
  const needPro = (fn) => { if (pro.live() && !pro.has()) { showPro(pro, t, () => { viewer && viewer.refreshPro(); fn(); }); return true; } return false; };

  const stamp = () => new Date().toISOString().slice(0, 10);
  const fileStamp = (d) => (d ? stampOf(d).replace(/[: ]/g, (c) => (c === ' ' ? '_' : '')) : 'nodate');

  async function zipConvs(convs, me, label) {
    let dir = null; try { dir = await pickOutputFolder(); } catch (e) { return; }
    const out = new ZipOut(safeName(`${name} ${label} ${stamp()}`), dir);
    let n = 0;
    for (const c of convs) {
      const folder = convs.length > 1 ? safeName(c.name) + '/' : '';
      const paths = new Map(); const used = new Set();
      for (const m of c.messages) for (const x of m.media || []) {
        let p = 'media/' + safeName(x.name); let k = 2; while (used.has(p.toLowerCase())) p = 'media/' + safeName(x.name).replace(/(\.[^.]+)?$/, ` (${k++})$1`);
        try { const b = await x.blob(); await out.add(folder + p, new Uint8Array(await b.arrayBuffer()), m.ts || undefined); used.add(p.toLowerCase()); paths.set(x, p); } catch (e) { /* not in the export */ }
        if (++n % 20 === 0) busy(t('saving', { n }));
      }
      await out.add(folder + 'chat.html', new TextEncoder().encode(chatHtml(c, me, (x) => paths.get(x), c.name)), new Date());
    }
    const files = await out.close();
    show('viewer'); toast(t('savedZip', { f: files.join(', ') }));
    nudge.success();
  }
  function toast(m) { const d = el('div', { class: 'toast', role: 'status' }, m); document.body.append(d); setTimeout(() => d.remove(), 5000); }

  const exporters = {
    html: (c, me) => zipConvs([c], me, c.name).catch((e) => { show('viewer'); toast(t('err', { m: e.message })); }),
    all: (cs, me) => zipConvs(cs, me, 'all').catch((e) => { show('viewer'); toast(t('err', { m: e.message })); }),
    txt: async (c) => { await saveTo(null, safeName(c.name) + '.txt', new Blob(['\ufeff' + chatTxt(c)], { type: 'text/plain' }), new Set()); nudge.success(); },
    csv: async (c) => { await saveTo(null, safeName(c.name) + '.csv', csvBlob(chatCsvRows(c)), new Set()); nudge.success(); },
    media: async (c) => {
      let dir = null; try { dir = await pickOutputFolder(); } catch (e) { return; }
      const out = new ZipOut(safeName(`${c.name} media ${stamp()}`), dir); const used = new Set(); let n = 0;
      try {
        for (const m of c.messages) for (const x of m.media || []) {
          let p = fileStamp(m.ts) + ' ' + safeName(x.name); let k = 2; while (used.has(p.toLowerCase())) p = p.replace(/(\.[^.]+)?$/, ` (${k++})$1`);
          try { const b = await x.blob(); await out.add(p, new Uint8Array(await b.arrayBuffer()), m.ts || undefined); used.add(p.toLowerCase()); } catch (e) {}
          if (++n % 20 === 0) busy(t('saving', { n }));
        }
        const files = await out.close(); show('viewer'); toast(t('savedZip', { f: files.join(', ') })); nudge.success();
      } catch (e) { show('viewer'); toast(t('err', { m: e.message })); }
    },
  };

  async function open(list, fromLibrary) {
    alertBox('');
    if (!list.length) return;
    busy(t('reading'));
    let convs;
    try { convs = await parse(list, (m, p) => busy(m, p), t); } catch (e) { show('start'); alertBox(e.userMessage || t('err', { m: e.message || String(e) })); return; }
    convs = (convs || []).filter((c) => c.messages.length);
    if (!convs.length) { show('start'); alertBox(t('none')); return; }
    if (library && !fromLibrary) { try { await library.add(list, convs, { isPro: () => !pro.live() || pro.has(), needPro, t, toast }); } catch (e) {} }
    $('docname').textContent = convs.length === 1 ? convs[0].name : t('nChats', { n: convs.length });
    show('viewer');
    viewer = mountChat($('viewer'), { t, convs, lang: LANG, isPro: () => !pro.live() || pro.has(), needPro, exporters,
      keep: library && library.keep ? (c) => library.keep(c, { isPro: () => !pro.live() || pro.has(), needPro, t, toast }) : null });
    nudge.success();
  }

  $('backBtn').onclick = () => { $('viewer').replaceChildren(); viewer = null; $('docname').textContent = ''; show('start'); if (library) library.draw(open, t); };
  for (const [b, i] of [['fileBtn', 'fileIn'], ['dirBtn', 'dirIn']]) if ($(b)) $(b).onclick = () => $(i).click();
  for (const i of ['fileIn', 'dirIn']) if ($(i)) $(i).onchange = (e) => { open(filesFromInput(e.target.files)); e.target.value = ''; };
  dropZone(open, filesFromDrop);
  Promise.resolve(pro.init()).catch(() => {}).finally(() => nudge.webNote());
  showMore({ from: key, lang: LANG, where: () => pro.where() });
  window['__' + key] = { open, pro, get viewer() { return viewer; } };
  show('start');
  if (library) library.draw(open, t);
  return { t, pro };
}

/** Common page texts for the chat apps (the app adds its own). */
export const SHELL_TEXT = {
  en: { reading: 'Reading…', saving: 'Saving… {n} files', savedZip: 'Saved {f}.', err: 'Something went wrong: {m}', privacy: 'Privacy', back: '← Open another', nChats: '{n} chats' },
  ja: { reading: '読み込み中…', saving: '保存中… {n} 件', savedZip: '{f} を保存しました。', err: '問題が起きました：{m}', privacy: 'プライバシー', back: '← 別のファイルを開く', nChats: '{n} 件のトーク' },
};
