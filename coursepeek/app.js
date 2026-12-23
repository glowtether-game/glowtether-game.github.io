import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop a course export here (.imscc)", "sub": "Read a course export without the learning platform: modules, pages, assignments, quizzes and files, saved as web pages or Word. Everything stays on this PC.", "hint": "Canvas: Settings › Export Course Content. Moodle, Blackboard and Schoology can export Common Cartridge too.", "tag": "Opens .imscc, .zip files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save the whole course as web pages with all files, or as one Word document.", "proTitle": "Coursepeek full version", "proBody": "With the full version you can save the whole course as web pages with all files, or as one Word document."},
  ja: {"drop": "コースの書き出しをここにドラッグ（.imscc）", "sub": "学習システムがなくても、コースの書き出しのモジュール・ページ・課題・テスト・ファイルを見て、Web ページや Word で保存します。すべてこの PC の中で動きます。", "hint": "Canvas の「Settings › Export Course Content」で作れます。Moodle・Blackboard・Schoology も Common Cartridge で書き出せます。", "tag": "対応する形式：.imscc・.zip", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：コース全体を、ファイルごと Web ページで、または 1 つの Word で保存。", "proTitle": "Coursepeek 完全版", "proBody": "完全版でできること：コース全体を、ファイルごと Web ページで、または 1 つの Word で保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'coursepeek', name: 'Coursepeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
