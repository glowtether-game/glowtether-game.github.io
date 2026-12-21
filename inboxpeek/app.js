import { Unzip, UnzipInflate } from './vendor/fflate.js';
import { startChatApp, SHELL_TEXT } from './vendor/chatapp.js';
import { mediaKind } from './vendor/chatview.js';
import { openStore } from './vendor/idb.js';
import { $, el } from './vendor/appkit.js';
import { isThread, readThread, threadKey, ownerOf, makeFinder } from './src/metamsg.js';

const VERSION = '1.0.0';
const FREE_KEPT = 2;
const T = {
  en: { ...SHELL_TEXT.en,
    drop: 'Drop your Facebook or Instagram download (zip files or folder) here', sub: 'Every Messenger and Instagram chat, readable again, with emoji, accents and photos. Everything stays on this PC.',
    chooseFile: 'Choose the zip files', chooseFolder: 'Choose the unzipped folder',
    hint: 'Accounts Center › Your information and permissions › Download your information › choose Messages, format JSON. Encrypted Messenger chats: Messenger › Settings › End-to-end encrypted chats › Message storage › Download secure storage data.',
    tag: 'Fixes the broken letters (“Ã©”, “ð\u009f\u0098\u0082”) that Meta’s files show in other programs.', none: 'No chats were found. Choose the zip files of your download in JSON format (not HTML), or the unzipped folder.',
    htmlOnly: 'This download is in HTML format. Please request it again with the format “JSON”.',
    saved: 'Your kept chats', savedNote: 'Chats you keep (the “Keep” button) stay on this PC so you can open them again without the download.', openSaved: 'Open', delSaved: 'Remove',
    freeSaved: 'The free version keeps {n} chats. The full version keeps as many as you like.', keptOne: 'Kept “{c}” on this PC.', already: '“{c}” is already kept.',
    proTitle: 'Inboxpeek full version', proBody: 'Save chats as a web page with photos, as text or as a table for Excel, save every chat at once, save all photos and keep any number of chats on this PC.',
  },
  ja: { ...SHELL_TEXT.ja,
    drop: 'Facebook か Instagram のダウンロード（zip かフォルダー）をここにドラッグ', sub: 'Messenger と Instagram のすべてのトークを、絵文字・アクセント・写真つきで読めるように戻します。すべてこの PC の中で動きます。',
    chooseFile: 'zip ファイルを選ぶ', chooseFolder: '展開したフォルダーを選ぶ',
    hint: 'アカウントセンター › あなたの情報とアクセス許可 › 個人情報をダウンロード › メッセージを選び、形式は JSON に。暗号化された Messenger のトーク：Messenger › 設定 › エンドツーエンド暗号化されたチャット › メッセージの保存 › 安全なストレージのデータをダウンロード。',
    tag: 'Meta のファイルをほかのソフトで開くと出る文字化け（「Ã©」など）を直して表示します。', none: 'トークが見つかりませんでした。JSON 形式（HTML ではなく）のダウンロードの zip か、展開したフォルダーを選んでください。',
    htmlOnly: 'このダウンロードは HTML 形式です。形式を「JSON」にして、もう一度リクエストしてください。',
    saved: '残したトーク', savedNote: '「残す」を押したトークはこの PC に残り、ダウンロードがなくてもあとで開けます。', openSaved: '開く', delSaved: '消す',
    freeSaved: '無料版では {n} 件まで残せます。完全版では何件でも残せます。', keptOne: '「{c}」をこの PC に残しました。', already: '「{c}」はもう残してあります。',
    proTitle: 'Inboxpeek 完全版', proBody: 'トークを写真つきの Web ページ・テキスト・Excel 用の表で保存、すべてのトークをまとめて保存、写真の一括保存、残せるトークの数も無制限です。',
  },
};

const wantJson = (p) => /\.json$/i.test(p) && (/\/messages\//i.test('/' + p) || !p.includes('/') || /secure|e2ee|encrypted/i.test(p));
const wantMedia = (p) => /\/messages\//i.test('/' + p) && !/\.json$/i.test(p) && !/\/$/.test(p);

async function parse(list, busy, t) {
  if (list[0] && list[0].saved) return [fromSaved(list[0].saved)];
  const jsons = [], media = new Map(); let n = 0, html = false;
  const add = (path, getBlob) => { if (wantJson(path)) jsons.push([path, getBlob]); else if (wantMedia(path)) media.set(path, getBlob); else if (/\/messages\/.*\.html$/i.test('/' + path)) html = true; };
  for (const { file, path } of list) {
    if (/\.zip$/i.test(path)) {
      const uz = new Unzip(); uz.register(UnzipInflate); const done = [];
      uz.onfile = (f) => { if (/\/messages\/.*\.html$/i.test('/' + f.name)) { html = true; return; } if (!wantJson(f.name) && !wantMedia(f.name)) return; const parts = []; f.ondata = (e, d, fin) => { if (e) throw e; parts.push(d); if (fin) done.push([f.name, new Blob(parts)]); }; f.start(); };
      const r = file.stream().getReader();
      for (;;) { const { value, done: end } = await r.read(); uz.push(value || new Uint8Array(0), !!end); while (done.length) { const [nm, b] = done.shift(); add(nm, () => b); if (++n % 200 === 0) busy(t('reading') + ' ' + n); } if (end) break; }
    } else add(path, () => file);
  }
  const groups = new Map();
  for (const [p, get] of jsons) {
    let o; try { o = JSON.parse(await get().text()); } catch (e) { continue; }
    if (!isThread(o)) continue;
    const k = /message_\d+\.json$/i.test(p) ? threadKey(p) : p;
    if (!groups.has(k)) groups.set(k, []); groups.get(k).push(o);
  }
  if (!groups.size && html) { const e = new Error('html'); e.userMessage = t('htmlOnly'); throw e; }
  const threads = [...groups].map(([k, parts]) => readThread(parts, k));
  const me = ownerOf(threads);
  const find = makeFinder([...media.keys()]);
  return threads.map((th) => ({ id: th.id, name: th.name + (th.source === 'Instagram' ? ' · Instagram' : ''), me,
    messages: th.messages.map((m) => ({ ts: m.ts, from: m.from, text: m.text, sys: m.sys, media: m.files.map((u) => { const p = find(u); const nm = u.split('/').pop(); return { name: nm, kind: mediaKind(nm), blob: async () => { if (!p) throw new Error('missing'); return media.get(p)(); } }; }) })) }));
}

// Kept chats: the chat itself (messages and its photos) is stored in IndexedDB on this PC.
const store = openStore('inboxpeek');
function fromSaved(r) { return { id: r.id, name: r.name, me: r.me, messages: r.messages.map((m) => ({ ...m, ts: m.ts ? new Date(m.ts) : null, media: m.media.map((x) => ({ name: x.name, kind: x.kind, blob: async () => { if (!x.data) throw new Error('missing'); return x.data; } })) })) }; }
const library = {
  async add() {},
  async keep(conv, { isPro, needPro, t, toast }) {
    const all = await store.all();
    if (all.some((r) => r.id === conv.id)) { toast(t('already', { c: conv.name })); return; }
    if (!isPro() && all.length >= FREE_KEPT) { needPro(() => library.keep(conv, { isPro: () => true, needPro, t, toast })); return; }
    const messages = [];
    for (const m of conv.messages) {
      const media = [];
      for (const x of m.media || []) { let data = null; try { data = await x.blob(); } catch (e) {} media.push({ name: x.name, kind: x.kind, data }); }
      messages.push({ ts: m.ts ? +m.ts : null, from: m.from, text: m.text, sys: !!m.sys, media });
    }
    await store.put({ id: conv.id, name: conv.name, me: conv.me || '', at: Date.now(), count: messages.length, messages });
    toast(t('keptOne', { c: conv.name }));
  },
  async draw(open, t) {
    const box = $('library'); if (!box) return;
    let all = []; try { all = (await store.all()).sort((a, b) => b.at - a.at); } catch (e) {}
    box.hidden = !all.length;
    $('libList').replaceChildren(...all.map((r) => el('li', {}, el('div', {}, el('b', {}, r.name), el('small', {}, `${new Date(r.at).toLocaleDateString()} · ${r.count.toLocaleString()}`)),
      el('button', { class: 'btn primary', onclick: () => open([{ saved: r, path: 'saved', file: null }], true) }, t('openSaved')),
      el('button', { class: 'btn ghost', onclick: async () => { await store.del(r.id); library.draw(open, t); } }, t('delSaved')))));
    const p = window.__inboxpeek?.pro;
    $('libFree').hidden = !(p && p.live() && !p.has());
    $('libFree').textContent = t('freeSaved', { n: FREE_KEPT });
  },
};

startChatApp({ key: 'inboxpeek', name: 'Inboxpeek', storeId: '', sku: 'inboxpeek_full', version: VERSION, live: false, T, parse, library });
