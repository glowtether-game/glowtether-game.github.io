import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop your Grok or DeepSeek data export here", "sub": "Read, search and save your Grok and DeepSeek conversations as Markdown, with every code block as a file. Everything stays on this PC.", "hint": "Grok: Settings › Data controls › Download account data. DeepSeek: Settings › Data › Export data.", "tag": "Opens .zip, .json files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every chat at once and all code blocks as files.", "proTitle": "Botkeep full version", "proBody": "With the full version you can save every chat at once and all code blocks as files."},
  ja: {"drop": "Grok か DeepSeek のデータの書き出しをここにドラッグ", "sub": "Grok と DeepSeek の会話を読んで検索し、Markdown で保存。コードはすべてファイルに取り出せます。すべてこの PC の中で動きます。", "hint": "Grok は「設定 › データ管理 › アカウントデータをダウンロード」、DeepSeek は「設定 › データ › データをエクスポート」です。", "tag": "対応する形式：.zip・.json", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべての会話の一括保存と、すべてのコードのファイル保存。", "proTitle": "Botkeep 完全版", "proBody": "完全版でできること：すべての会話の一括保存と、すべてのコードのファイル保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'botkeep', name: 'Botkeep', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
