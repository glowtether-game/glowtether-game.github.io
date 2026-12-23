import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop PGN files here (Chess.com, Lichess or any other)", "sub": "See your results by opening, colour, time control and rating from Chess.com and Lichess, and replay any game. Everything stays on this PC.", "hint": "Lichess: your profile › Export games. Chess.com: Games › select › Download.", "tag": "Opens .pgn files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save all games as one clean PGN, only the lost games, and every table for Excel.", "proTitle": "Chesslog full version", "proBody": "With the full version you can save all games as one clean PGN, only the lost games, and every table for Excel."},
  ja: {"drop": "PGN をここにドラッグ（Chess.com・Lichess など）", "sub": "Chess.com・Lichess の対局を、序盤・手番・持ち時間・レートごとに集計し、どの対局も盤で再生できます。すべてこの PC の中で動きます。", "hint": "Lichess はプロフィールの「対局をエクスポート」、Chess.com は「Games」で選んでダウンロードできます。", "tag": "対応する形式：.pgn", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべての対局の PGN、負けた対局だけの PGN、すべての表の Excel を保存。", "proTitle": "Chesslog 完全版", "proBody": "完全版でできること：すべての対局の PGN、負けた対局だけの PGN、すべての表の Excel を保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'chesslog', name: 'Chesslog', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
