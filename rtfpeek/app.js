import { startApp } from './vendor/engine.js';
import { parse, toHtml, toText, toDocxBlocks } from './src/parse.js';
import { docxBlob } from './vendor/docx.js';
const T = {
  en: { drop: 'Drop RTF documents (.rtf) here', sub: 'Read RTF documents with their formatting, links, tables and pictures, search them, and convert them to Word, web pages, plain text or Markdown – one file or many.', hint: 'RTF comes from WordPad, Mac TextEdit, old Word versions, and many apps that export “rich text”.', tag: 'Text in any code page (Western, Japanese, Chinese, Korean, Cyrillic…) and Unicode is read correctly.', docs: 'Documents', words: 'Words', pics: 'Pictures', title: 'Title', author: 'Author', file: 'File', docx: 'This document as Word (.docx)', txt: 'This document as text (.txt)', allDocx: 'Every document as Word (.zip)', allTxt: 'Every document as text (.zip)', allHtml: 'Every document as a web page (.zip)',
    freeNote: 'Free version: read every document and convert one at a time. The full version converts every open document at once.', proTitle: 'Rtfpeek full version', proBody: 'Convert every open RTF document at once to Word, web pages or plain text.' },
  ja: { drop: 'RTF の文書（.rtf）をここにドラッグ', sub: 'RTF の文書を書式・リンク・表・画像つきで読んで検索し、Word・Web ページ・テキスト・Markdown に変換できます。1 つでも、まとめてでも。', hint: 'RTF は WordPad、Mac のテキストエディット、古い Word、「リッチテキスト」で書き出す多くのアプリから来ます。', tag: 'どの文字コード（欧文・日本語・中国語・韓国語・キリル文字など）や Unicode の文字も正しく読みます。', docs: '文書', words: '語数', pics: '画像', title: 'タイトル', author: '作成者', file: 'ファイル', docx: 'この文書を Word で（.docx）', txt: 'この文書をテキストで（.txt）', allDocx: 'すべての文書を Word で（.zip）', allTxt: 'すべての文書をテキストで（.zip）', allHtml: 'すべての文書を Web ページで（.zip）',
    freeNote: '無料版では、すべての文書を読み、1 つずつ変換できます。完全版では、開いたすべての文書をまとめて変換できます。', proTitle: 'Rtfpeek 完全版', proBody: '開いたすべての RTF の文書を、まとめて Word・Web ページ・テキストに変換できます。' },
};
startApp({ key: 'rtfpeek', name: 'Rtfpeek', version: '1.0.0', T,
  async parse(list, { t }) {
    const ds = await parse(list); if (!ds) return null;
    const stem = (d) => d.file.replace(/\.[^.]+$/, '');
    const docxOf = async (d) => new Uint8Array(await docxBlob(toDocxBlocks(d), d.info.title || stem(d)).arrayBuffer());
    const acts = [[t('allDocx'), '', async (c) => { const out = []; for (const d of ds) out.push([stem(d) + '.docx', await docxOf(d)]); c.zipSave('RTF as Word.zip', out); }, true], [t('allTxt'), '', (c) => c.zipSave('RTF as text.zip', ds.map((d) => [stem(d) + '.txt', toText(d)])), true], [t('allHtml'), '', (c) => c.zipSave('RTF as web pages.zip', ds.map((d) => [stem(d) + '.html', `<!doctype html><meta charset="utf-8"><title>${stem(d)}</title>` + toHtml(d)])), true]];
    return { title: ds.map((d) => d.file).join(', '), sections: [
      { kind: 'items', title: t('docs'), items: ds.map((d) => ({ title: d.info.title || stem(d), sub: `${d.file} · ${d.words} ${t('words').toLowerCase()}`, meta: [[t('file'), d.file], [t('author'), d.info.author || ''], [t('words'), d.words], [t('pics'), d.images.length]].filter(([, v]) => v !== ''), html: toHtml(d), text: toText(d), images: d.images, file: stem(d), extra: (c) => c.el('div', { class: 'dv-att' }, c.el('button', { class: 'btn', onclick: async () => c.save(stem(d) + '.docx', await docxOf(d)) }, t('docx')), ' ', c.el('button', { class: 'btn', onclick: () => c.save(stem(d) + '.txt', toText(d)) }, t('txt'))) })), actions: acts },
    ] };
  } });
