import { startApp } from './vendor/engine.js';
import { parse, bookMd } from './src/parse.js';
const T = {
  en: { drop: 'Drop KoboReader.sqlite from your Kobo here', sub: 'Read every highlight and note from your Kobo e-reader, by book and chapter, and save them as Markdown for Obsidian or Notion, Word or a table.', hint: 'Connect the Kobo with a USB cable. In File Explorer, turn on “Hidden items”; the file is in the .kobo folder on the Kobo drive.', tag: 'The database is only read; nothing on the Kobo is changed.', books: 'Books', highlights: 'Highlights', notes: 'Notes', bookmarks: 'Bookmarks', perYear: 'Highlights per year', kinds: 'Kinds', all: 'All highlights', book: 'Book', author: 'Author', chapter: 'Chapter', text: 'Text', note: 'Note', date: 'Added', kind: 'Kind', color: 'Colour',
    freeNote: 'Free version: read everything, save one book at a time and up to 100 rows of a table. The full version saves every book at once.', proTitle: 'Kobomark full version', proBody: 'Save the highlights of every Kobo book at once as Markdown, web pages or one Word file, and every highlight as a table for Excel.' },
  ja: { drop: 'Kobo の KoboReader.sqlite をここにドラッグ', sub: 'Kobo 端末のハイライトとメモを本・章ごとに読み、Obsidian・Notion 用の Markdown、Word、表で保存できます。', hint: 'Kobo を USB ケーブルでつなぎ、エクスプローラーで「隠しファイル」を表示にします。Kobo のドライブの .kobo フォルダーにあります。', tag: 'データベースは読むだけで、Kobo の中は何も変えません。', books: '本', highlights: 'ハイライト', notes: 'メモ', bookmarks: 'しおり', perYear: '年ごとのハイライト', kinds: '種類', all: 'すべてのハイライト', book: '本', author: '著者', chapter: '章', text: '本文', note: 'メモ', date: '追加日', kind: '種類', color: '色',
    freeNote: '無料版では、すべて読めて、本を 1 冊ずつ、表を 100 行まで保存できます。完全版では、すべての本をまとめて保存できます。', proTitle: 'Kobomark 完全版', proBody: 'Kobo のすべての本のハイライトをまとめて Markdown・Web ページ・1 つの Word で、すべてのハイライトを Excel 用の表で保存できます。' },
};
let SQLp = null; const sql = () => (SQLp ||= window.initSqlJs({ locateFile: (f) => 'vendor/' + f }));
startApp({ key: 'kobomark', name: 'Kobomark', version: '1.0.0', storeId: '9NZBD3Q05L7J', live: false, T,
  async parse(list, { t }) {
    const d = await parse(list, { sql }); if (!d) return null;
    const n = (k) => d.kinds.find(([x]) => x === k)?.[1] || 0;
    return { title: `${d.books.length} ${t('books').toLowerCase()} · ${d.marks.length} ${t('highlights').toLowerCase()}`, sections: [
      { kind: 'items', title: t('books'), items: d.books.map((b) => ({ title: b.title, sub: `${b.author ? b.author + ' · ' : ''}${b.marks.length}`, meta: [[t('author'), b.author], [t('highlights'), b.marks.filter((m) => m.kind !== 'bookmark').length]], md: bookMd(b), file: b.title })) },
      { kind: 'table', title: t('all'), cols: [{ k: 'book', label: t('book') }, { k: 'author', label: t('author') }, { k: 'chapter', label: t('chapter') }, { k: 'kind', label: t('kind') }, { k: 'text', label: t('text'), wrap: true }, { k: 'note', label: t('note'), wrap: true }, { k: 'color', label: t('color') }, { k: 'date', label: t('date') }], rows: d.marks },
      { kind: 'overview', title: t('overview'), tiles: [[t('books'), d.books.length], [t('highlights'), n('highlight')], [t('notes'), n('note')], [t('bookmarks'), n('bookmark')]], charts: [{ title: t('perYear'), data: d.perYear }], lists: [{ title: t('books'), rows: d.books.map((b) => [b.title, b.marks.length]).slice(0, 15) }] },
    ] };
  } });
