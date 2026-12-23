import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop a Canvas quiz export or QTI zip here", "sub": "Turn Canvas quizzes and QTI files into printable tests and answer keys in Word, or into Moodle questions. Everything stays on this PC.", "hint": "Canvas: Settings › Export Course Content › Quiz. Moodle question XML also opens.", "tag": "Opens .zip, .xml, .imscc files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save the printable test, the answer key, Moodle questions and the question list for Excel.", "proTitle": "Quizpeek full version", "proBody": "With the full version you can save the printable test, the answer key, Moodle questions and the question list for Excel."},
  ja: {"drop": "Canvas のテストの書き出しや QTI の zip をここにドラッグ", "sub": "Canvas のテストや QTI を、印刷できる Word のテストと解答に、または Moodle の問題に変換します。すべてこの PC の中で動きます。", "hint": "Canvas の「Settings › Export Course Content › Quiz」で作れます。Moodle の XML も開けます。", "tag": "対応する形式：.zip・.xml・.imscc", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：印刷用テスト・解答・Moodle の問題・問題の一覧（Excel）を保存。", "proTitle": "Quizpeek 完全版", "proBody": "完全版でできること：印刷用テスト・解答・Moodle の問題・問題の一覧（Excel）を保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'quizpeek', name: 'Quizpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
