import { unzipSync } from './vendor/fflate.js';
import { startChatApp, SHELL_TEXT } from './vendor/chatapp.js';
import { mediaKind } from './vendor/chatview.js';
import { parseTelegram } from './src/telegram.js';

const VERSION = '1.0.0';
const T = {
  en: { ...SHELL_TEXT.en,
    drop: 'Drop your Telegram export folder or result.json here', sub: 'Read and search Telegram chats with their photos and files. Everything stays on this PC.',
    chooseFile: 'Choose result.json', chooseFolder: 'Choose the export folder', hint: 'In Telegram Desktop: Settings › Advanced › Export Telegram data (whole account), or ⋮ › Export chat history (one chat). Choose the format “Machine-readable JSON”.',
    tag: 'To see photos, choose the whole export folder (it holds result.json and the photos folder).', none: 'No Telegram messages were found. Choose result.json from a Telegram Desktop export made with “Machine-readable JSON”.',
    proTitle: 'Threadkeep Pro', proBody: 'Save chats as a web page with photos, as text or as a table for Excel, save every chat at once, save all photos and print whole chats.',
  },
  ja: { ...SHELL_TEXT.ja,
    drop: 'Telegram の書き出しフォルダーか result.json をここにドラッグ', sub: 'Telegram のトークを写真やファイルと一緒に読む・探す。すべてこの PC の中で動きます。',
    chooseFile: 'result.json を選ぶ', chooseFolder: '書き出しフォルダーを選ぶ', hint: 'Telegram Desktop で：設定 › 詳細設定 › Telegram のデータをエクスポート（アカウント全体）、または ⋮ › チャット履歴をエクスポート（1 つのトーク）。形式は「Machine-readable JSON」を選んでください。',
    tag: '写真も見るには、書き出しフォルダーごと選んでください（result.json と写真のフォルダーが入っています）。', none: 'Telegram のメッセージが見つかりませんでした。「Machine-readable JSON」で書き出した result.json を選んでください。',
    proTitle: 'Threadkeep Pro', proBody: 'トークを写真つきの Web ページ・テキスト・Excel 用の表で保存。すべてのトークをまとめて保存、写真をまとめて保存、トーク全体の印刷ができます。',
  },
};

async function parse(list, busy, t) {
  const files = new Map(); let json = null, root = '';
  for (const { file, path } of list) {
    if (/\.zip$/i.test(path)) {
      busy(t('reading'));
      for (const [n, u] of Object.entries(unzipSync(new Uint8Array(await file.arrayBuffer())))) {
        if (/(^|\/)result\.json$/i.test(n)) { json = new Blob([u]); root = n.slice(0, n.length - 'result.json'.length); }
        else files.set(n, new Blob([u]));
      }
    } else if (/(^|\/)result\.json$/i.test(path) || (/\.json$/i.test(path) && !json)) { json = file; root = path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : ''; }
    else files.set(path, file);
  }
  if (!json) return [];
  const convs = parseTelegram(JSON.parse(await json.text()));
  const get = (p) => files.get(root + p) || files.get(p) || null;
  return convs.map((c) => ({ ...c, messages: c.messages.map((m) => ({ ...m, media: m.files.map((f) => { const b = get(f.path); const kind = f.media === 'photo' ? 'image' : f.media === 'voice_message' || f.media === 'audio_file' ? 'audio' : f.media === 'video_file' || f.media === 'video_message' || f.media === 'animation' ? 'video' : mediaKind(f.name); return { name: f.name, kind, blob: async () => { if (!b) throw new Error('missing'); return b; } }; }) })) }));
}

startChatApp({ key: 'threadkeep', name: 'Threadkeep', storeId: '9NS7M7818C91', sku: 'threadkeep_pro', version: VERSION, live: false, T, parse });
