import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop meeting transcripts or chat files here (.vtt, .txt, .docx)", "sub": "Turn Zoom, Teams and Otter transcripts into clean minutes: joined sentences, speakers, talking time and chat. Everything stays on this PC.", "hint": "Zoom saves audio_transcript.vtt and chat.txt; Teams saves .vtt or .docx; Otter saves .txt.", "tag": "Opens .vtt, .srt, .txt, .docx files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save minutes in Word, every transcript at once and every table for Excel.", "proTitle": "Meetpeek full version", "proBody": "With the full version you can save minutes in Word, every transcript at once and every table for Excel."},
  ja: {"drop": "会議の文字起こしやチャットをここにドラッグ（.vtt・.txt・.docx）", "sub": "Zoom・Teams・Otter の文字起こしを、文をつないだ読みやすい議事録に。発言者・話した時間・チャットも見られます。すべてこの PC の中で動きます。", "hint": "Zoom は audio_transcript.vtt と chat.txt、Teams は .vtt か .docx、Otter は .txt で保存できます。", "tag": "対応する形式：.vtt・.srt・.txt・.docx", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：Word の議事録、すべての文字起こしの一括保存、表の Excel 保存。", "proTitle": "Meetpeek 完全版", "proBody": "完全版でできること：Word の議事録、すべての文字起こしの一括保存、表の Excel 保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'meetpeek', name: 'Meetpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
