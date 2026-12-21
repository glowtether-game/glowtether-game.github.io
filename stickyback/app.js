import { startNotesApp } from './vendor/notesapp.js';
import { zipSync, strToU8 } from './vendor/fflate.js';
import { saveTo } from './vendor/appkit.js';
import { readNotes, applyWal, noWalHeader, THEMES } from './src/plum.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop a copied plum.sqlite (Sticky Notes) here', sub: 'Read every note from an old PC, a backup or a broken Windows – also notes marked as deleted that are still in the file. Everything stays on this PC.',
    chooseFile: 'Choose plum.sqlite',
    hint: 'The file is in %LOCALAPPDATA%\\Packages\\Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe\\LocalState (on an old drive: Users\\<name>\\AppData\\Local\\Packages\\…). If there is a plum.sqlite-wal file next to it, choose both: the newest notes are often only in that one.',
    tag: 'For the Sticky Notes app of Windows 10 and 11 (version 3 and later). The new Sticky Notes inside OneNote keeps its notes online and has no plum.sqlite.',
    none: 'No notes were found in this file.', nNotes: '{n} notes', notPlum: 'This file is not a Sticky Notes database (no “Note” table). Choose plum.sqlite from the LocalState folder.',
    walUsed: 'The newest changes from plum.sqlite-wal were included.', ntAllTags: 'All colours', ntTrash: 'Deleted', ntPick: 'Choose a note on the left.', ntSave: 'Save as',
    ntFree: 'Free version: read every note and save one note at a time. The full version saves every note at once and makes the put-back package.',
    putBack: 'Put back…', putBackSub: 'A zip with a clean plum.sqlite and the steps to put your notes back into Sticky Notes', putSaved: 'Saved {f}. Open “How to put the notes back.txt” in the zip.',
    proTitle: 'Stickyback full version', proBody: 'Save every note at once as Markdown, Word or web pages, and make a ready “put back” package (a clean plum.sqlite with the newest changes and the steps) to bring your notes back into Sticky Notes.',
  },
  ja: {
    drop: 'コピーした plum.sqlite（付箋）をここにドラッグ', sub: '古い PC・バックアップ・起動しない Windows から、すべての付箋を読めます。削除の印がついて、まだファイルに残っている付箋も表示します。すべてこの PC の中で動きます。',
    chooseFile: 'plum.sqlite を選ぶ',
    hint: 'ファイルは %LOCALAPPDATA%\\Packages\\Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe\\LocalState にあります（古いドライブでは Users\\<名前>\\AppData\\Local\\Packages\\…）。隣に plum.sqlite-wal があれば両方選んでください。いちばん新しい付箋はそちらにだけ入っていることがよくあります。',
    tag: 'Windows 10・11 の付箋アプリ（バージョン 3 以降）用です。OneNote の中の新しい付箋はメモをオンラインに置くため、plum.sqlite がありません。',
    none: 'このファイルには付箋がありませんでした。', nNotes: '{n} 枚の付箋', notPlum: 'このファイルは付箋のデータベースではありません（「Note」の表がありません）。LocalState フォルダーの plum.sqlite を選んでください。',
    walUsed: 'plum.sqlite-wal にあった新しい変更も含めています。', ntAllTags: 'すべての色', ntTrash: '削除済み', ntPick: '左の一覧から付箋を選んでください。', ntSave: '保存',
    ntFree: '無料版では、すべての付箋を読めて、1 枚ずつ保存できます。完全版ではまとめて保存でき、元に戻すためのセットも作れます。',
    putBack: '元に戻す…', putBackSub: 'きれいな plum.sqlite と、付箋アプリに戻す手順を入れた zip', putSaved: '{f} を保存しました。zip の中の「How to put the notes back.txt」を開いてください。',
    proTitle: 'Stickyback 完全版', proBody: 'すべての付箋をまとめて Markdown・Word・Web ページで保存でき、付箋アプリに戻すためのセット（新しい変更も含めたきれいな plum.sqlite と手順）も作れます。',
  },
};

const STEPS = `How to put the notes back into Sticky Notes
============================================
1. Close Sticky Notes. In Task Manager, make sure "Microsoft Sticky Notes" is not running.
2. Press Windows + R, paste this and press Enter:
   %LOCALAPPDATA%\\Packages\\Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe\\LocalState
3. Rename the plum.sqlite that is there to plum.sqlite.old (and plum.sqlite-wal / plum.sqlite-shm, if there are any, to .old as well).
4. Copy plum.sqlite from this zip into that folder.
5. Open Sticky Notes. Your notes are back.
If you are signed in to Sticky Notes, syncing can add or bring back the notes of your Microsoft account as well.
To undo: close Sticky Notes, delete the new plum.sqlite and rename plum.sqlite.old back.

付箋を元に戻す手順
==================
1. 付箋アプリを閉じます。タスクマネージャーで「Microsoft Sticky Notes」が動いていないことを確かめてください。
2. Windows キー + R を押し、次を貼り付けて Enter：
   %LOCALAPPDATA%\\Packages\\Microsoft.MicrosoftStickyNotes_8wekyb3d8bbwe\\LocalState
3. そこにある plum.sqlite の名前を plum.sqlite.old に変えます（plum.sqlite-wal・plum.sqlite-shm があれば、それも .old に）。
4. この zip の中の plum.sqlite を、そのフォルダーにコピーします。
5. 付箋アプリを開くと、付箋が戻っています。
付箋アプリで Microsoft アカウントにサインインしている場合は、同期でアカウントの付箋も加わることがあります。
元に戻すとき：付箋アプリを閉じ、新しい plum.sqlite を消して、plum.sqlite.old の名前を戻してください。
`;

let lastDb = null; // the clean database bytes (with the -wal changes), for the put-back package

async function parse(list, busy, t) {
  const db = list.find((x) => /\.sqlite$/i.test(x.path) || /plum/i.test(x.path) && !/-(wal|shm)$/i.test(x.path));
  if (!db) return [];
  const wal = list.find((x) => /-wal$/i.test(x.path));
  let bytes = new Uint8Array(await db.file.arrayBuffer()), used = false;
  if (wal) { const r = applyWal(bytes, new Uint8Array(await wal.file.arrayBuffer())); bytes = r.bytes; used = r.frames > 0; }
  bytes = noWalHeader(bytes);
  const SQL = await window.initSqlJs({ locateFile: (f) => 'vendor/' + f });
  let rows = [];
  const d = new SQL.Database(bytes);
  try {
    const has = d.exec("SELECT name FROM sqlite_master WHERE type='table' AND name='Note'");
    if (!has.length) { const e = new Error('not plum'); e.userMessage = t('notPlum'); throw e; }
    const st = d.prepare('SELECT * FROM Note'); while (st.step()) rows.push(st.getAsObject()); st.free();
    lastDb = d.export();
  } finally { d.close(); }
  if (used) setTimeout(() => { const x = document.createElement('div'); x.className = 'toast'; x.textContent = t('walUsed'); document.body.append(x); setTimeout(() => x.remove(), 5000); }, 300);
  return readNotes(rows);
}

startNotesApp({ key: 'stickyback', storeId: '', name: 'Stickyback', sku: 'stickyback_full', version: VERSION, live: false, T, parse, freeExport: 1, print: true, colors: THEMES,
  extra: (t) => [{ id: 'putBack', label: t('putBack'), title: t('putBackSub'), run: async function go({ isPro, needPro, toast }) {
    if (!isPro()) { if (needPro(() => go({ isPro: () => true, needPro, toast }))) return; }
    if (!lastDb) return;
    const zip = zipSync({ 'plum.sqlite': lastDb, 'How to put the notes back.txt': strToU8('\ufeff' + STEPS.replace(/\n/g, '\r\n')) }, { level: 6 });
    const n = await saveTo(null, 'Sticky Notes put back.zip', new Blob([zip], { type: 'application/zip' }), new Set()); toast(t('putSaved', { f: n }));
  } }] });
