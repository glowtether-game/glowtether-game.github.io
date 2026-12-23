import { startApp } from './vendor/engine.js';
import { parse, bookMarkdown } from './src/parse.js';
import { ymd, byKey, byCount, tally } from './vendor/util.js';
import { docxBlob } from './vendor/docx.js';

const T = {
  en: { drop: 'Drop your Kindle “My Clippings.txt” here', sub: 'See every highlight and note sorted by book, and save them as Markdown, Word or CSV. Everything stays on this PC.', hint: 'Connect the Kindle with a USB cable. The file is in the “documents” folder of the Kindle drive.', tag: 'Works with My Clippings.txt from any Kindle e-reader, in any language.', books: 'books', bookTab: 'Books', highlights: 'Highlights', notes: 'Notes', removed: 'Repeated highlights left out', byYear: 'Highlights by year', topBooks: 'Most highlighted books', allClips: 'All clippings', cBook: 'Book', cAuthor: 'Author', cKind: 'Kind', cPage: 'Page', cLoc: 'Location', cDate: 'Added', cText: 'Text', bookDocx: 'Every book in one Word file (.docx)', bookDocxSub: 'One heading per book',
    freeNote: 'Free version: read everything and save one book at a time. The full version saves every book at once (Markdown for Obsidian or Notion, web pages, Word) and the whole list for Excel.',
    proTitle: 'Cliptale full version', proBody: 'Save the highlights of every book at once as Markdown, web pages or one Word file, and every clipping as an Excel table.' },
  ja: { drop: 'Kindle の「My Clippings.txt」をここにドラッグ', sub: 'ハイライトとメモを本ごとに並べて、Markdown・Word・CSV で保存できます。すべてこの PC の中で動きます。', hint: 'Kindle を USB ケーブルでつなぐと、Kindle のドライブの「documents」フォルダーにあります。', tag: 'どの言語の Kindle 端末の My Clippings.txt にも対応しています。', books: '冊', bookTab: '本', highlights: 'ハイライト', notes: 'メモ', removed: '重複して除いたハイライト', byYear: '年ごとのハイライト数', topBooks: 'ハイライトの多い本', allClips: 'すべての切り抜き', cBook: '本', cAuthor: '著者', cKind: '種類', cPage: 'ページ', cLoc: '位置', cDate: '追加日', cText: '本文', bookDocx: 'すべての本を 1 つの Word に（.docx）', bookDocxSub: '本ごとに見出しをつけます',
    freeNote: '無料版では、すべて読めて、本を 1 冊ずつ保存できます。完全版では、すべての本をまとめて保存（Obsidian・Notion 用の Markdown、Web ページ、Word）し、一覧を Excel 用に保存できます。',
    proTitle: 'Cliptale 完全版', proBody: 'すべての本のハイライトを Markdown・Web ページ・1 つの Word でまとめて保存し、切り抜きの一覧を Excel の表で保存できます。' },
};
const ctx = startApp({ key: 'cliptale', name: 'Cliptale', version: '1.0.0', storeId: '9NK2H5HN32DF', live: false, T, free: { rows: 100 },
  async parse(list, ctx) {
    const d = await parse(list); if (!d) return null; const { t } = ctx;
    const kind = (k) => t(k === 'note' ? 'notes' : 'highlights');
    return { title: `${d.books.length} ${t('books')}`, sections: [
      { kind: 'items', title: t('bookTab'), items: d.books.map((b) => ({ title: b.title, sub: `${b.author ? b.author + ' · ' : ''}${b.clips.length} · ${b.last ? ymd(b.last) : ''}`, md: bookMarkdown(b, { head: false }), file: b.title, meta: [[t('cAuthor'), b.author || '—'], [t('highlights'), b.clips.filter((c) => c.kind === 'highlight').length], [t('notes'), b.clips.filter((c) => c.kind === 'note').length]] })),
        listCols: [[t('cBook'), (i) => i.title], [t('cAuthor'), (i) => i.meta[0][1]], [t('highlights'), (i) => i.meta[1][1]], [t('notes'), (i) => i.meta[2][1]]],
        actions: [[t('bookDocx'), t('bookDocxSub'), (c) => c.save('Kindle highlights.docx', docxBlob(d.books.flatMap((b) => [{ type: 'h1', runs: [{ text: b.title }] }, b.author ? { type: 'meta', runs: [{ text: b.author }] } : null, ...b.clips.map((cl) => ({ type: cl.kind === 'note' ? 'p' : 'quote', runs: [{ text: (cl.kind === 'note' ? 'Note: ' : '') + cl.text, b: cl.kind === 'note' }] }))].filter(Boolean)), 'Kindle highlights')), true]] },
      { kind: 'overview', title: t('overview'), tiles: [[t('books'), d.books.length], [t('highlights'), d.clips.filter((c) => c.kind === 'highlight').length], [t('notes'), d.clips.filter((c) => c.kind === 'note').length], [t('removed'), d.raw - d.clips.length]],
        charts: [{ title: t('byYear'), data: byKey(d.years) }], lists: [{ title: t('topBooks'), rows: d.books.map((b) => [b.title, b.clips.length]).sort((a, b) => b[1] - a[1]).slice(0, 15) }] },
      { kind: 'table', title: t('allClips'), cols: [{ k: 'title', label: t('cBook') }, { k: 'author', label: t('cAuthor') }, { k: 'kindL', label: t('cKind') }, { k: 'page', label: t('cPage') }, { k: 'loc', label: t('cLoc') }, { k: 'date', label: t('cDate') }, { k: 'text', label: t('cText') }], rows: d.clips.map((c) => ({ ...c, kindL: kind(c.kind) })) },
    ] };
  } });
