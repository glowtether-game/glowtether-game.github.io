import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop winmail.dat here", "sub": "Open winmail.dat from Outlook and get the real attachments, message text and meeting details out. Everything stays on this PC.", "hint": "Outlook sometimes packs attachments into a file called winmail.dat. Save it from the mail and drop it here.", "tag": "Opens .dat, .tnef files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save all attachments at once from any number of files.", "proTitle": "Datpeek full version", "proBody": "With the full version you can save all attachments at once from any number of files."},
  ja: {"drop": "winmail.dat をここにドラッグ", "sub": "Outlook の winmail.dat を開き、本当の添付ファイル・本文・予定の内容を取り出します。すべてこの PC の中で動きます。", "hint": "Outlook から届いた添付が winmail.dat になることがあります。メールから保存して、ここにドラッグしてください。", "tag": "対応する形式：.dat・.tnef", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：いくつものファイルから、すべての添付をまとめて保存。", "proTitle": "Datpeek 完全版", "proBody": "完全版でできること：いくつものファイルから、すべての添付をまとめて保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'datpeek', name: 'Datpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
