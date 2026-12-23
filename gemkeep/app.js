import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your Google Takeout (Gemini activity) here", "sub": "Read, search and save your Gemini questions and answers from Google Takeout, grouped into sessions. Everything stays on this PC.", "hint": "takeout.google.com › deselect all › My Activity › choose only “Gemini Apps”; JSON is best.", "tag": "Opens .zip, .json, .html files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every session at once as Markdown for Obsidian or web pages, and every prompt for Excel.", "proTitle": "Gemkeep full version", "proBody": "With the full version you can save every session at once as Markdown for Obsidian or web pages, and every prompt for Excel."},
  ja: {"drop": "Google Takeout（Gemini のアクティビティ）をここにドラッグ", "sub": "Google Takeout の Gemini の質問と回答を、会話ごとにまとめて読み、検索して保存します。すべてこの PC の中で動きます。", "hint": "takeout.google.com で「選択をすべて解除」→「マイ アクティビティ」→「Gemini アプリ」だけを選びます。形式は JSON がおすすめです。", "tag": "対応する形式：.zip・.json・.html", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべての会話を Obsidian 用の Markdown や Web ページで、すべての質問を Excel で保存。", "proTitle": "Gemkeep 完全版", "proBody": "完全版でできること：すべての会話を Obsidian 用の Markdown や Web ページで、すべての質問を Excel で保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'gemkeep', name: 'Gemkeep', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
