import { startChatApp, SHELL_TEXT } from './vendor/chatapp.js';
import { openStore } from './vendor/idb.js';
import { $, el } from './vendor/appkit.js';
import { statsView, STATS_TEXT } from './vendor/statsview.js';
import { LANG } from './vendor/appkit.js';
import { parseLine, mergeExports } from './src/line.js';

const VERSION = '1.0.0';
const FREE_SAVED = 2;
const T = {
  en: { ...SHELL_TEXT.en, ...STATS_TEXT.en,
    drop: 'Drop a saved LINE chat history (.txt) here', sub: 'Read it as chat bubbles and search it. Everything stays on this PC.',
    chooseFile: 'Choose the .txt file', hint: 'In LINE: open the chat › ≡ (menu) › Settings › Export chat history (iPhone: “Send chat history”). Save the .txt file to your PC.',
    tag: 'Works with exports from iPhone and Android, in Japanese, English and other languages. LINE does not put photos or stickers in the text file, so they show as [Photo] or [Sticker].',
    none: 'No messages were found. Choose the .txt file that LINE made with “Export chat history”.',
    saved: 'Your saved chats', savedNote: 'Chats you open are kept here on this PC so you can open them again.', openSaved: 'Open', delSaved: 'Remove',
    freeSaved: 'The free version keeps {n} chats here. The full version keeps as many as you like.', keptOne: 'Kept "{c}" in Your saved chats.',
    merged: 'Joined {n} exports of “{c}” into one chat.', mergeFree: 'You opened {n} exports of “{c}”. The full version joins them into one chat, without repeats.',
    proTitle: 'Linekeep full version', proBody: 'Save chats as a web page, as text or as a table for Excel, print whole chats or save them as PDF, join several exports of one chat, see the statistics, and keep any number of chats.',
  },
  ja: { ...SHELL_TEXT.ja, ...STATS_TEXT.ja,
    drop: '保存した LINE のトーク履歴（.txt）をここにドラッグ', sub: '吹き出しで読む・探す。すべてこの PC の中で動きます。',
    chooseFile: '.txt ファイルを選ぶ', hint: 'LINE で：トークを開く › ≡（メニュー）› 設定 › トーク履歴を送信（またはトーク履歴を保存）。できた .txt ファイルをパソコンに保存してください。',
    tag: 'iPhone・Android のどちらにも、日本語・英語などの言語にも対応しています。LINE のテキストには写真やスタンプは入らないため、[写真]・[スタンプ] と表示します。',
    none: 'メッセージが見つかりませんでした。LINE の「トーク履歴を送信／保存」で作った .txt ファイルを選んでください。',
    saved: '保存したトーク', savedNote: '開いたトークはこの PC に残り、あとでまた開けます。', openSaved: '開く', delSaved: '消す',
    freeSaved: '無料版では {n} 件まで残せます。完全版では何件でも残せます。', keptOne: '「{c}」を保存したトークに残しました。',
    merged: '「{c}」の書き出し {n} 個を 1 つのトークにまとめました。', mergeFree: '「{c}」の書き出しを {n} 個開きました。完全版では、重なりを除いて 1 つのトークにまとめられます。',
    proTitle: 'Linekeep 完全版', proBody: 'トークを Web ページ・テキスト・Excel 用の表で保存、トーク全体の印刷や PDF 保存、同じトークの書き出しのまとめ、統計、残せるトークの数も無制限です。',
  },
};

let app = null;
const full = () => !app || !app.pro.live() || app.pro.has();
const later = (m) => setTimeout(() => app && app.toast(m), 600);

async function readText(file) {
  const buf = await file.arrayBuffer();
  try { return new TextDecoder('utf-8', { fatal: true }).decode(buf); } catch (e) {}
  const u = new Uint8Array(buf);
  if (u[0] === 0xff && u[1] === 0xfe) return new TextDecoder('utf-16le').decode(buf);
  return new TextDecoder('shift_jis').decode(buf);
}

async function parse(list, busy, t) {
  const chats = [];
  for (const { file, path } of list) {
    if (!/\.txt$/i.test(path)) continue;
    const c = parseLine(await readText(file));
    if (!c.messages.length) continue;
    c.name = c.name || path.split('/').pop().replace(/^\[LINE\]\s*/, '').replace(/\.txt$/i, '');
    chats.push(c);
  }
  const groups = new Map(); for (const c of chats) { if (!groups.has(c.name)) groups.set(c.name, []); groups.get(c.name).push(c); }
  const out = [];
  for (const [name, g] of groups) {
    if (g.length > 1 && full()) { out.push(mergeExports(g)); later(t('merged', { n: g.length, c: name })); }
    else { if (g.length > 1) later(t('mergeFree', { n: g.length, c: name })); out.push(...g.map((c, i) => (g.length > 1 ? { ...c, name: `${c.name} (${i + 1})` } : c))); }
  }
  return out.map((c, i) => ({ id: c.name + i, name: c.name, me: '', messages: c.messages.map((m) => ({ ...m, media: [] })) }));
}

// Saved chats: the original .txt files are kept in IndexedDB on this PC.
const store = openStore('linekeep');
const library = {
  async add(list, convs, { isPro, t, toast }) {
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
    const p = window.__linekeep?.pro;
    $('libFree').hidden = !(p && p.live() && !p.has());
    $('libFree').textContent = t('freeSaved', { n: FREE_SAVED });
  },
};

const tt = (k) => (T[LANG] || T.en)[k] ?? T.en[k] ?? k;
app = startChatApp({ key: 'linekeep', name: 'Linekeep', storeId: '', sku: 'linekeep_full', version: VERSION, live: false, T, parse, library,
  viewOpts: { statsPro: true, moreStats: statsView(tt, LANG) } });
export { parse };
