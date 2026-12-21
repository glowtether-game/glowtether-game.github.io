import { Unzip, UnzipInflate, unzipSync } from './vendor/fflate.js';
import { startChatApp, SHELL_TEXT } from './vendor/chatapp.js';
import { mediaKind } from './vendor/chatview.js';
import { openStore } from './vendor/idb.js';
import { $, el } from './vendor/appkit.js';
import { parseChat, chatName } from './src/whatsapp.js';

const VERSION = '1.0.1';
const FREE_SAVED = 2;
const T = {
  en: { ...SHELL_TEXT.en,
    drop: 'Drop an exported WhatsApp chat here (.zip or .txt)', sub: 'Read it like on your phone, search it, see the photos. Everything stays on this PC.',
    chooseFile: 'Choose the chat file', chooseFolder: 'Choose a folder', hint: 'In WhatsApp: open the chat › ⋮ (or the name) › More › Export chat › Include media. Send the .zip to your PC.',
    tag: 'Works with exports from Android and iPhone, in any language.', none: 'No messages were found. Choose the .zip or the .txt file that WhatsApp made with "Export chat".',
    saved: 'Your saved chats', savedNote: 'Chats you open are kept here on this PC so you can open them again.', openSaved: 'Open', delSaved: 'Remove',
    freeSaved: 'The free version keeps {n} chats here. Pro keeps as many as you like.', keptOne: 'Kept "{c}" in Your saved chats.',
    proTitle: 'Chatpeek Pro', proBody: 'Save chats as a web page with photos, as text or as a table for Excel. Save all photos at once, print a whole chat and keep any number of chats.',
  },
  ja: { ...SHELL_TEXT.ja,
    drop: '書き出した WhatsApp のトーク（.zip か .txt）をここにドラッグ', sub: 'スマホと同じ見た目で読む・探す・写真を見る。すべてこの PC の中で動きます。',
    chooseFile: 'トークのファイルを選ぶ', chooseFolder: 'フォルダーを選ぶ', hint: 'WhatsApp で：トークを開く › ⋮（または名前）› その他 › トークをエクスポート › メディアを含める。できた .zip をパソコンに送ってください。',
    tag: 'Android・iPhone のどちらの書き出しにも、どの言語にも対応しています。', none: 'メッセージが見つかりませんでした。WhatsApp の「トークをエクスポート」で作った .zip か .txt を選んでください。',
    saved: '保存したトーク', savedNote: '開いたトークはこの PC に残り、あとでまた開けます。', openSaved: '開く', delSaved: '消す',
    freeSaved: '無料版では {n} 件まで残せます。Pro では何件でも残せます。', keptOne: '「{c}」を保存したトークに残しました。',
    proTitle: 'Chatpeek Pro', proBody: 'トークを写真つきの Web ページ・テキスト・Excel 用の表で保存。写真をまとめて保存、トーク全体の印刷、残せるトークの数も無制限です。',
  },
};

/** Reads one export: a zip, or a txt with media files next to it. */
async function readExport(group, busy, t) {
  const media = new Map(); let txt = null, title = '';
  for (const { file, path } of group) {
    if (/\.zip$/i.test(path)) {
      title = file.name;
      const files = unzipSync(new Uint8Array(await file.arrayBuffer()));
      for (const [n, u] of Object.entries(files)) {
        const base = n.split('/').pop();
        if (/\.txt$/i.test(base) && (!txt || /chat/i.test(base))) txt = new TextDecoder().decode(u);
        else if (base) media.set(base, u);
      }
    } else if (/\.txt$/i.test(path)) { txt = await file.text(); title = title || file.name; }
    else media.set(path.split('/').pop(), file);
  }
  if (txt == null) return null;
  const { messages } = parseChat(txt, (n) => media.has(n));
  const blobOf = (n) => async () => { const v = media.get(n); if (!v) throw new Error('missing'); return v instanceof Blob ? v : new Blob([v]); };
  const name = chatName(title.split('/').pop());
  const people = [...new Set(messages.filter((m) => !m.sys && m.from).map((m) => m.from))];
  const me = people.length === 2 ? people.find((p) => !name.toLowerCase().includes(p.toLowerCase()) && !p.toLowerCase().includes(name.toLowerCase())) || '' : '';
  return { id: title, name, me, messages: messages.map((m) => ({ ...m, media: m.files.map((n) => ({ name: n, kind: mediaKind(n), blob: blobOf(n) })) })) };
}

async function parse(list, busy, t) {
  // one chat per zip; loose txt + media files in one folder count as one chat
  const zips = list.filter((x) => /\.zip$/i.test(x.path));
  const loose = list.filter((x) => !/\.zip$/i.test(x.path));
  const out = [];
  let i = 0;
  for (const z of zips) { busy(t('reading'), i++ / Math.max(1, zips.length)); const c = await readExport([z], busy, t); if (c) out.push(c); }
  if (loose.some((x) => /\.txt$/i.test(x.path))) {
    const byDir = new Map(); for (const x of loose) { const d = x.path.includes('/') ? x.path.slice(0, x.path.lastIndexOf('/')) : ''; if (!byDir.has(d)) byDir.set(d, []); byDir.get(d).push(x); }
    for (const g of byDir.values()) if (g.some((x) => /\.txt$/i.test(x.path))) { const c = await readExport(g, busy, t); if (c) out.push(c); }
  }
  return out;
}

// Saved chats: the original export files are kept in IndexedDB on this PC.
const store = openStore('chatpeek');
const library = {
  async add(list, convs, { isPro, needPro, t, toast }) {
    const all = await store.all();
    const id = list.map((x) => x.path + ':' + x.file.size).join('|');
    if (all.some((r) => r.id === id)) return;
    if (!isPro() && all.length >= FREE_SAVED) return;
    await store.put({ id, name: convs.map((c) => c.name).join(', '), at: Date.now(), count: convs.reduce((a, c) => a + c.messages.length, 0), files: list.map((x) => ({ path: x.path, file: x.file })) });
    toast(t('keptOne', { c: convs.map((c) => c.name).join(', ') }));
  },
  async draw(open, t) {
    const box = $('library'); if (!box) return;
    let all = []; try { all = (await store.all()).sort((a, b) => b.at - a.at); } catch (e) {}
    box.hidden = !all.length;
    $('libList').replaceChildren(...all.map((r) => el('li', {}, el('div', {}, el('b', {}, r.name), el('small', {}, `${new Date(r.at).toLocaleDateString()} · ${r.count.toLocaleString()}`)),
      el('button', { class: 'btn primary', onclick: () => open(r.files, true) }, t('openSaved')),
      el('button', { class: 'btn ghost', onclick: async () => { await store.del(r.id); library.draw(open, t); } }, t('delSaved')))));
    const p = window.__chatpeek?.pro;
    $('libFree').hidden = !(p && p.live() && !p.has());
    $('libFree').textContent = t('freeSaved', { n: FREE_SAVED });
  },
};

startChatApp({ key: 'chatpeek', name: 'Chatpeek', storeId: '9P98HFFKM522', sku: 'chatpeek_pro', version: VERSION, live: false, T, parse, library });
export { parse };
