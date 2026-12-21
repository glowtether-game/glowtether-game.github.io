import { startNotesApp } from './vendor/notesapp.js';
import { parseNote, noteSplitter } from './src/enex.js';

const VERSION = '1.0.1';
const T = {
  en: {
    drop: 'Drop Evernote export files (.enex) here', sub: 'Open, read and search your Evernote notes with their pictures and files. Everything stays on this PC.',
    chooseFile: 'Choose .enex files', chooseFolder: 'Choose a folder', hint: 'In Evernote: select notes or a notebook › Export › ENEX. Then save notes as Markdown (Obsidian, Notion), Word or web pages.',
    tag: 'Large exports and many notebooks at once are fine. Nothing needs an Evernote account.', none: 'No notes were found. Choose .enex files exported from Evernote.', nNotes: '{n} notes',
    proTitle: 'Enexpeek Pro', proBody: 'Save every note at once as Markdown with pictures and attachments (for Obsidian, Notion and others), as Word or as web pages. The free version saves up to 10 notes at a time.',
  },
  ja: {
    drop: 'Evernote の書き出し（.enex）をここにドラッグ', sub: 'Evernote のノートを、画像や添付と一緒に開く・読む・探す。すべてこの PC の中で動きます。',
    chooseFile: '.enex ファイルを選ぶ', chooseFolder: 'フォルダーを選ぶ', hint: 'Evernote で：ノートかノートブックを選ぶ › エクスポート › ENEX。ノートは Markdown（Obsidian・Notion 用）・Word・Web ページで保存できます。',
    tag: '大きな書き出しや、たくさんのノートブックもまとめて開けます。Evernote のアカウントは要りません。', none: 'ノートが見つかりませんでした。Evernote から書き出した .enex ファイルを選んでください。', nNotes: '{n} 件のノート',
    proTitle: 'Enexpeek Pro', proBody: 'すべてのノートを、画像と添付つきの Markdown（Obsidian・Notion など用）・Word・Web ページでまとめて保存できます。無料版では一度に 10 件まで保存できます。',
  },
};

async function parse(list, busy, t) {
  const notes = []; let n = 0;
  for (const { file, path } of list) {
    if (!/\.enex$/i.test(path)) continue;
    const book = path.split('/').pop().replace(/\.enex$/i, '');
    const feed = noteSplitter(); const dec = new TextDecoder(); const r = file.stream().getReader();
    const take = (xs) => { for (const x of xs) { const note = parseNote(x, `${book}#${n++}`); note.tags = [book, ...note.tags.filter((g) => g !== book)]; notes.push(note); if (n % 50 === 0) busy(t('reading', { n })); } };
    for (;;) { const { value, done } = await r.read(); take(feed(dec.decode(value || new Uint8Array(0), { stream: !done }), done)); if (done) break; }
  }
  return notes.map((note) => ({ ...note, attachments: note.resources.map((res) => ({ name: res.name || `${res.hash.slice(0, 8)}.${(res.mime.split('/')[1] || 'bin').replace(/[^a-z0-9]/gi, '')}`, mime: res.mime, ref: res.hash, inline: !!res.inline, blob: async () => new Blob([res.bytes], { type: res.mime }) })) }));
}

startNotesApp({ key: 'enexpeek', storeId: '9NS2VVND3Z8S', name: 'Enexpeek', sku: 'enexpeek_pro', version: VERSION, live: false, T, parse,
  imgFor: (note, src) => (src.startsWith('res:') ? note.attachments.find((a) => a.ref === src.slice(4)) || null : null) });
