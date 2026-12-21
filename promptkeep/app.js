import { Unzip, UnzipInflate } from './vendor/fflate.js';
import { startNotesApp } from './vendor/notesapp.js';
import { readExport, toNote, matchAsset, monthOf } from './src/aichat.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop your ChatGPT or Claude export here (.zip or conversations.json)', sub: 'Every chat in a fast list: read, search and save as Markdown, Word, HTML or PDF. Everything stays on this PC.',
    chooseFile: 'Choose the export', chooseFolder: 'Choose the unzipped folder',
    hint: 'ChatGPT: Settings › Data controls › Export data (the link arrives by email). Claude: Settings › Privacy › Export data. Choose the zip as it is.',
    tag: 'Works with the ChatGPT and the Claude data export, also both at once. Pictures inside the export are shown.',
    none: 'No chats were found. Choose the zip from the ChatGPT or Claude export, or the conversations.json inside it.', nNotes: '{n} chats',
    ntSearch: 'Search all chats…', ntAllTags: 'ChatGPT and Claude', ntArchived: 'Archived', ntSave: 'Save as', ntPick: 'Choose a chat on the left.', ntCount: '{n} of {t} · {s} selected',
    ntNone: 'Tick the chats to save, or open a chat first.', ntUntitled: '(no title)',
    ntFree: 'Free version: save one chat at a time. The full version saves any number of chats at once, sorted into month folders.',
    proTitle: 'Promptkeep full version', proBody: 'Save any number of chats at once – or all of them – as Markdown (with front matter for Obsidian), Word or web pages, sorted into month folders, with the pictures and every code block as its own file.',
  },
  ja: {
    drop: 'ChatGPT か Claude の書き出し（.zip か conversations.json）をここにドラッグ', sub: 'すべての会話を一覧で読む・探す。Markdown・Word・HTML・PDF で保存。すべてこの PC の中で動きます。',
    chooseFile: '書き出しを選ぶ', chooseFolder: '展開したフォルダーを選ぶ',
    hint: 'ChatGPT：設定 › データコントロール › データをエクスポート（リンクがメールで届きます）。Claude：設定 › プライバシー › データをエクスポート。zip のまま選べます。',
    tag: 'ChatGPT と Claude のどちらの書き出しにも、両方まとめてにも対応。書き出しに入っている画像も表示します。',
    none: '会話が見つかりませんでした。ChatGPT か Claude の書き出しの zip か、中の conversations.json を選んでください。', nNotes: '{n} 件の会話',
    ntSearch: 'すべての会話を検索…', ntAllTags: 'ChatGPT と Claude', ntArchived: 'アーカイブ', ntSave: '保存', ntPick: '左の一覧から会話を選んでください。', ntCount: '{t} 件中 {n} 件 · {s} 件選択',
    ntNone: '保存する会話にチェックを入れるか、先に会話を開いてください。', ntUntitled: '（題名なし）',
    ntFree: '無料版では、一度に 1 件ずつ保存できます。完全版では何件でも（全部でも）まとめて、月ごとのフォルダーに分けて保存できます。',
    proTitle: 'Promptkeep 完全版', proBody: '何件でも（全部でも）まとめて、Markdown（Obsidian 用の前書きつき）・Word・Web ページで保存。月ごとのフォルダーに分け、画像とコードのかたまりは別のファイルにします。',
  },
};

const mimeOf = (n) => (/\.png$/i.test(n) ? 'image/png' : /\.jpe?g$/i.test(n) ? 'image/jpeg' : /\.gif$/i.test(n) ? 'image/gif' : /\.webp$/i.test(n) ? 'image/webp' : 'application/octet-stream');

async function parse(list, busy, t) {
  const jsons = [], pics = new Map(); let n = 0;
  const keep = (path, getBlob) => {
    const base = path.split('/').pop();
    if (/^conversations(-\d+)?\.json$/i.test(base)) jsons.push([path, getBlob]);
    else if (/\.(png|jpe?g|gif|webp)$/i.test(base)) pics.set(path, getBlob); // HEIC etc. are never decoded
  };
  for (const { file, path } of list) {
    if (/\.zip$/i.test(path)) {
      const uz = new Unzip(); uz.register(UnzipInflate); const done = [];
      uz.onfile = (f) => { const b = f.name.split('/').pop(); if (!/^conversations(-\d+)?\.json$/i.test(b) && !/\.(png|jpe?g|gif|webp)$/i.test(b)) return; const parts = []; f.ondata = (e, d, fin) => { if (e) throw e; parts.push(d); if (fin) done.push([f.name, new Blob(parts, { type: mimeOf(f.name) })]); }; f.start(); };
      const r = file.stream().getReader();
      for (;;) { const { value, done: end } = await r.read(); uz.push(value || new Uint8Array(0), !!end); while (done.length) { const [nm, b] = done.shift(); keep(nm, () => b); if (++n % 50 === 0) busy(t('reading', { n })); } if (end) break; }
    } else keep(path, () => file);
  }
  const names = [...pics.keys()];
  const notes = [];
  for (const [, get] of jsons) {
    let data; try { data = JSON.parse(await get().text()); } catch (e) { continue; }
    for (const c of readExport(data)) {
      notes.push(toNote(c, (id) => { const p = matchAsset(id, names); return p ? { name: p.split('/').pop(), mime: mimeOf(p), blob: async () => pics.get(p)() } : null; }));
    }
  }
  const seen = new Set();
  return notes.filter((x) => (seen.has(x.id) ? false : (seen.add(x.id), true)));
}

startNotesApp({ key: 'promptkeep', storeId: '', name: 'Promptkeep', sku: 'promptkeep_full', version: VERSION, live: false, T, parse, freeExport: 1, print: true,
  folderOf: (n) => monthOf(n.created),
  imgFor: (note, src) => (src.startsWith('att:') ? note.attachments.find((a) => a.ref === src.slice(4)) || null : null) });
