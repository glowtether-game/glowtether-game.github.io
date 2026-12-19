import { Unzip, UnzipInflate } from './vendor/fflate.js';
import { startNotesApp } from './vendor/notesapp.js';
import { keepNote, isKeep, KEEP_COLORS } from './src/keep.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop your Google Takeout zip or the Keep folder here', sub: 'Read and search every Google Keep note, with labels, lists and pictures. Everything stays on this PC.',
    chooseFile: 'Choose the Takeout zip', chooseFolder: 'Choose the Keep folder', hint: 'Get it at takeout.google.com › Deselect all › tick Keep › Next step › Create export. Then save notes as Markdown (Obsidian, Notion) or Word.',
    tag: 'Works with the zip as it is, even when Takeout splits it into several parts.', none: 'No Keep notes were found. Choose the Takeout zip with Keep in it, or the Takeout/Keep folder.', nNotes: '{n} notes',
    proTitle: 'Keepout Pro', proBody: 'Save every note at once as Markdown with pictures (for Obsidian, Notion and others), as Word or as web pages. The free version saves up to 10 notes at a time.',
  },
  ja: {
    drop: 'Google Takeout の zip か Keep のフォルダーをここにドラッグ', sub: 'Google Keep のすべてのメモを、ラベル・リスト・画像と一緒に読む・探す。すべてこの PC の中で動きます。',
    chooseFile: 'Takeout の zip を選ぶ', chooseFolder: 'Keep のフォルダーを選ぶ', hint: 'takeout.google.com › すべての選択を解除 › Keep にチェック › 次のステップ › エクスポートを作成。メモは Markdown（Obsidian・Notion 用）や Word で保存できます。',
    tag: 'zip のまま開けます。Takeout が複数に分けた zip もまとめて選べます。', none: 'Keep のメモが見つかりませんでした。Keep を含む Takeout の zip か、Takeout/Keep のフォルダーを選んでください。', nNotes: '{n} 件のメモ',
    proTitle: 'Keepout Pro', proBody: 'すべてのメモを、画像つきの Markdown（Obsidian・Notion など用）・Word・Web ページでまとめて保存できます。無料版では一度に 10 件まで保存できます。',
  },
};

async function parse(list, busy, t) {
  const jsons = [], files = new Map(); let n = 0;
  const keep = (path, getBytes, size) => { if (/\.json$/i.test(path)) jsons.push([path, getBytes]); else if (!/\.html$/i.test(path)) files.set(path.split('/').pop().toLowerCase(), getBytes); };
  for (const { file, path } of list) {
    if (/\.zip$/i.test(path)) {
      const uz = new Unzip(); uz.register(UnzipInflate); const done = [];
      uz.onfile = (f) => { if (!/(^|\/)Keep\//i.test(f.name) || /\.html$/i.test(f.name)) return; const parts = []; let len = 0; f.ondata = (e, d, fin) => { if (e) throw e; parts.push(d); len += d.length; if (fin) done.push([f.name, new Blob(parts)]); }; f.start(); };
      const r = file.stream().getReader();
      for (;;) { const { value, done: end } = await r.read(); uz.push(value || new Uint8Array(0), !!end); while (done.length) { const [nm, b] = done.shift(); keep(nm, () => b); if (++n % 100 === 0) busy(t('reading', { n })); } if (end) break; }
    } else keep(path, () => file);
  }
  const notes = [];
  for (const [path, get] of jsons) {
    try { const o = JSON.parse(await get().text()); if (!isKeep(o)) continue; notes.push({ path, ...keepNote(o, path) }); } catch (e) {}
  }
  const find = (p) => { const b = p.split('/').pop().toLowerCase(); if (files.has(b)) return files.get(b); const stem = b.replace(/\.[^.]+$/, ''); for (const [k, v] of files) if (k.replace(/\.[^.]+$/, '') === stem) return v; return null; };
  return notes.map((n) => ({ ...n, attachments: n.files.map((f) => { const g = find(f.path); return { name: f.path.split('/').pop(), mime: f.mime, ref: f.path, inline: /^image\//.test(f.mime), blob: async () => { if (!g) throw new Error('missing'); return g(); } }; }) }));
}

startNotesApp({ key: 'keepout', storeId: '9NLKQCDCCFKZ', name: 'Keepout', sku: 'keepout_pro', version: VERSION, live: false, T, parse, colors: KEEP_COLORS,
  imgFor: (note, src) => (src.startsWith('att:') ? note.attachments.find((a) => a.ref === src.slice(4)) || null : null) });
