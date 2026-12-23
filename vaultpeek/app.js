import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop a password export here (.1pux, .json, .csv)", "sub": "Check a password export for reused and weak passwords and convert it for another password manager, all on your PC. Everything stays on this PC.", "hint": "1Password, Bitwarden, Chrome, Edge, Firefox, Safari, LastPass, Dashlane, KeePass, NordPass, Proton Pass. Delete the export file afterwards.", "tag": "Opens .1pux, .json, .csv files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can convert to Bitwarden, Chrome, Apple Passwords and KeePass.", "proTitle": "Vaultpeek full version", "proBody": "With the full version you can convert to Bitwarden, Chrome, Apple Passwords and KeePass."},
  ja: {"drop": "パスワードの書き出しをここにドラッグ（.1pux・.json・.csv）", "sub": "パスワードの書き出しから使い回しや弱いものを見つけ、別のパスワード管理アプリ用に変換します。すべてこの PC の中で動きます。", "hint": "1Password・Bitwarden・Chrome・Edge・Firefox・Safari・LastPass・Dashlane・KeePass・NordPass・Proton Pass に対応。使い終わったら書き出しファイルを消してください。", "tag": "対応する形式：.1pux・.json・.csv", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：Bitwarden・Chrome・Apple のパスワード・KeePass 用への変換。", "proTitle": "Vaultpeek 完全版", "proBody": "完全版でできること：Bitwarden・Chrome・Apple のパスワード・KeePass 用への変換。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'vaultpeek', name: 'Vaultpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
