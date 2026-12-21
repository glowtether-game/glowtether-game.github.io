import { startChatApp, SHELL_TEXT } from './vendor/chatapp.js';
import { mediaKind } from './vendor/chatview.js';
import { listTar } from './src/tar.js';
import { parseSkype } from './src/skype.js';

const VERSION = '1.0.1';
const T = {
  en: { ...SHELL_TEXT.en,
    drop: 'Drop your Skype export here (.tar or messages.json)', sub: 'Read and search every Skype chat, with photos and files. Everything stays on this PC.',
    chooseFile: 'Choose the export file', hint: 'Get your export at go.skype.com/export (sign in › Conversations and Files › Submit request › Download). Choose the .tar file as it is; you do not need to unpack it.',
    tag: 'Large exports work too. Photos and files are shown when the export includes them.', none: 'No Skype messages were found. Choose the .tar file from the Skype export page, or the messages.json inside it.',
    proTitle: 'Oldchat Pro', proBody: 'Save chats as a web page with photos, as text or as a table for Excel, save every chat at once, save all photos and print whole chats.',
  },
  ja: { ...SHELL_TEXT.ja,
    drop: 'Skype の書き出し（.tar か messages.json）をここにドラッグ', sub: 'すべての Skype のトークを、写真やファイルと一緒に読む・探す。すべてこの PC の中で動きます。',
    chooseFile: '書き出しのファイルを選ぶ', hint: '書き出しは go.skype.com/export で（サインイン › 会話とファイル › 要求を送信 › ダウンロード）。.tar ファイルは展開せず、そのまま選べます。',
    tag: '大きな書き出しも開けます。写真やファイルは、書き出しに含まれていれば表示します。', none: 'Skype のメッセージが見つかりませんでした。Skype の書き出しページの .tar ファイルか、その中の messages.json を選んでください。',
    proTitle: 'Oldchat Pro', proBody: 'トークを写真つきの Web ページ・テキスト・Excel 用の表で保存。すべてのトークをまとめて保存、写真をまとめて保存、トーク全体の印刷ができます。',
  },
};

async function parse(list, busy, t) {
  let json = null; const media = [];
  for (const { file, path } of list) {
    if (/\.tar$/i.test(path)) {
      busy(t('reading'));
      for (const e of await listTar(file)) {
        if (/(^|\/)messages\.json$/i.test(e.path)) json = e.blob;
        else if (/(^|\/)media\//i.test(e.path) && !/\.json$/i.test(e.path)) media.push(e);
      }
    } else if (/messages\.json$/i.test(path) || (/\.json$/i.test(path) && !json)) json = file;
    else media.push({ path, blob: file });
  }
  if (!json) return [];
  const data = JSON.parse(await json.text());
  const { convs } = parseSkype(data);
  const byId = new Map();
  for (const m of media) { const b = m.path.split('/').pop(); byId.set(b.replace(/\.[^.]+$/, ''), m.blob); byId.set(b, m.blob); }
  const find = (id) => { if (!id) return null; if (byId.has(id)) return byId.get(id); for (const [k, v] of byId) if (k.startsWith(id)) return v; return null; };
  return convs.map((c) => ({ ...c, messages: c.messages.map((m) => ({ ...m, media: m.files.map((f) => { const b = find(f.objectId); return { name: f.name, kind: mediaKind(f.name), blob: async () => { if (!b) throw new Error('missing'); return b; } }; }) })) }));
}

startChatApp({ key: 'oldchat', name: 'Oldchat', storeId: '9NDB55HVKB5C', sku: 'oldchat_pro', version: VERSION, live: false, T, parse });
