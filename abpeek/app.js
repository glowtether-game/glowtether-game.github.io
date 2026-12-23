import { startApp } from './vendor/engine.js';
import { parse, AREA } from './src/parse.js';
const T = {
  en: { drop: 'Drop an Android backup file (.ab) here', sub: 'Open Android “adb backup” files on Windows – also encrypted ones with your backup password – and see, open and save the files of each app inside.', hint: 'Made with “adb backup” on a PC (backup.ab). If you set a password on the phone when backing up, you will be asked for it.', tag: 'The password is only used on this PC to unlock the file and is never kept.', files: 'Files', apps: 'Apps', size: 'Total size', ver: 'Backup version', enc: 'Encryption', comp: 'Compressed', yes: 'yes', no: 'no', perApp: 'Size per app', kinds: 'Kinds of data', pw: 'This backup is encrypted. Enter the backup password:', unlock: 'Unlock', areas: 'Folders in an app: a = APK, f = files, db = databases, sp = settings, r = app data, ef = external files, _manifest = backup manifest.',
    freeNote: 'Free version: see every file, open them and save one at a time. The full version saves every file at once as a zip, keeping the folders.', proTitle: 'Abpeek full version', proBody: 'Save every file of the Android backup at once as a zip that keeps the app folders.' },
  ja: { drop: 'Android のバックアップファイル（.ab）をここにドラッグ', sub: 'Android の「adb backup」のファイルを Windows で開き（バックアップのパスワードで暗号化したものも）、アプリごとの中身を見て、開いて、保存できます。', hint: 'PC の「adb backup」で作るファイル（backup.ab）です。バックアップのときにスマホでパスワードを付けた場合は、そのパスワードを聞かれます。', tag: 'パスワードはこの PC の中でファイルを開くためだけに使い、残しません。', files: 'ファイル', apps: 'アプリ', size: '合計の大きさ', ver: 'バックアップのバージョン', enc: '暗号化', comp: '圧縮', yes: 'あり', no: 'なし', perApp: 'アプリごとの大きさ', kinds: 'データの種類', pw: 'このバックアップは暗号化されています。バックアップのパスワードを入れてください：', unlock: '開く', areas: 'アプリの中のフォルダー：a = APK、f = ファイル、db = データベース、sp = 設定、r = アプリのデータ、ef = 外部のファイル、_manifest = バックアップの目録。',
    freeNote: '無料版では、すべてのファイルを見て、開いて、1 つずつ保存できます。完全版では、アプリのフォルダーを保ったまま、すべてのファイルをまとめて zip で保存できます。', proTitle: 'Abpeek 完全版', proBody: 'Android のバックアップのすべてのファイルを、アプリのフォルダーを保った zip でまとめて保存できます。' },
};
let lastList = null, pwd = null;
startApp({ key: 'abpeek', name: 'Abpeek', version: '1.0.0', storeId: '9NPSMZ9Q2K2P', live: false, T,
  async parse(list, { t, fmtSize }) {
    if (list !== lastList) { lastList = list; pwd = null; }
    const d = await parse(list, { password: pwd }); if (!d) return null;
    if (d.needPassword) return { title: d.file || '', sections: [{ kind: 'custom', title: '🔒', render: (box, { el }) => { const inp = el('input', { class: 'dv-in', type: 'password', autocomplete: 'off', style: 'width:280px' }); const go = () => { pwd = inp.value; window.__abpeek.open(lastList); }; inp.onkeydown = (e) => { if (e.key === 'Enter') go(); }; box.append(el('div', { class: 'dv-card', style: 'padding:16px' }, el('p', {}, t('pw')), inp, ' ', el('button', { class: 'btn primary', onclick: go }, t('unlock')))); setTimeout(() => inp.focus(), 50); } }] };
    return { title: d.file, sections: [
      { kind: 'files', title: t('files'), files: d.entries, note: t('areas') },
      { kind: 'overview', title: t('overview'), tiles: [[t('files'), d.files], [t('apps'), d.apps.length], [t('size'), fmtSize(d.bytes)], [t('ver'), d.header.version], [t('enc'), d.header.encryption === 'none' ? t('no') : d.header.encryption], [t('comp'), d.header.compressed ? t('yes') : t('no')]], lists: [{ title: t('perApp'), rows: d.apps.map(([k, v]) => [k, fmtSize(v)]) }, { title: t('kinds'), rows: d.kinds.map(([k, v]) => [`${k} · ${AREA[k] || ''}`, v]) }] },
    ] };
  } });
