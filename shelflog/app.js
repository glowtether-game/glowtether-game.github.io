import { startApp } from './vendor/engine.js';
import { parse, goodreadsCsv } from './src/parse.js';
import { ymd } from './vendor/util.js';
const T = {
  en: { drop: 'Drop your Goodreads or StoryGraph library export (.csv) here', sub: 'See how much you read each year, your ratings, authors and reviews, and save your library for Excel or another site.', hint: 'Goodreads: My Books › Import and export › Export Library. StoryGraph: Manage account › Export StoryGraph library.', tag: 'Reads the Goodreads library export and The StoryGraph export.', books: 'books', read: 'Read', reading: 'Reading now', toread: 'Want to read', pages: 'Pages read', avg: 'Average rating', perYear: 'Books read by year', pagesYear: 'Pages read by year', authors: 'Most read authors', ratings: 'Your ratings', library: 'Library', reviews: 'Your reviews', cTitle: 'Title', cAuthor: 'Author', cStatus: 'Shelf', cRating: 'Rating', cPages: 'Pages', cYear: 'Published', cRead: 'Date read', cAdded: 'Added', cShelves: 'Tags / shelves', cSource: 'From', grCsv: 'Library as a Goodreads import file (.csv)', grCsvSub: 'For moving to Goodreads, StoryGraph or Libib',
    freeNote: 'Free version: every statistic and list, saving up to 100 books at a time. The full version saves the whole library, the Excel workbook and a Goodreads-format import file.',
    proTitle: 'Shelflog full version', proBody: 'Save your whole library as CSV or an Excel workbook, every review at once, and a Goodreads-format file to move your books to another site.' },
  ja: { drop: 'Goodreads か StoryGraph の書棚の書き出し（.csv）をここにドラッグ', sub: '年ごとに読んだ本の数、評価、著者、レビューを見て、書棚を Excel や別のサイト用に保存できます。', hint: 'Goodreads：My Books › Import and export › Export Library。StoryGraph：Manage account › Export StoryGraph library。', tag: 'Goodreads の書棚の書き出しと The StoryGraph の書き出しに対応しています。', books: '冊', read: '読んだ', reading: '読んでいる', toread: '読みたい', pages: '読んだページ', avg: '平均の評価', perYear: '年ごとの読んだ冊数', pagesYear: '年ごとの読んだページ数', authors: 'よく読んだ著者', ratings: 'あなたの評価', library: '書棚', reviews: 'レビュー', cTitle: '書名', cAuthor: '著者', cStatus: '棚', cRating: '評価', cPages: 'ページ', cYear: '出版年', cRead: '読んだ日', cAdded: '追加日', cShelves: 'タグ・棚', cSource: '書き出し元', grCsv: '書棚を Goodreads の取り込み形式で（.csv）', grCsvSub: 'Goodreads・StoryGraph・Libib への引っ越し用',
    freeNote: '無料版では、すべての集計と一覧を見られ、一度に 100 冊まで保存できます。完全版では、書棚全体、Excel のブック、Goodreads 形式の取り込みファイルを保存できます。',
    proTitle: 'Shelflog 完全版', proBody: '書棚全体を CSV や Excel のブックで、レビューをまとめて、別のサイトへ移すための Goodreads 形式のファイルを保存できます。' },
};
startApp({ key: 'shelflog', name: 'Shelflog', version: '1.0.0', storeId: '9P11BW3RP2B2', live: false, T, free: { rows: 100 },
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null;
    const st = { read: t('read'), reading: t('reading'), 'to-read': t('toread'), dnf: 'DNF' };
    const rated = d.read.filter((b) => b.rating);
    return { title: `${d.books.length} ${t('books')}`, sections: [
      { kind: 'overview', title: t('overview'), tiles: [[t('read'), d.read.length], [t('reading'), d.books.filter((b) => b.status === 'reading').length], [t('toread'), d.books.filter((b) => b.status === 'to-read').length], [t('pages'), d.read.reduce((a, b) => a + b.pages, 0)], [t('avg'), rated.length ? Math.round((rated.reduce((a, b) => a + b.rating, 0) / rated.length) * 100) / 100 : '—']],
        charts: [{ title: t('perYear'), data: d.perYear }, { title: t('pagesYear'), data: d.pagesYear }, { title: t('ratings'), data: d.ratings }], lists: [{ title: t('authors'), rows: d.authors }] },
      { kind: 'table', title: t('library'), cols: [{ k: 'title', label: t('cTitle') }, { k: 'author', label: t('cAuthor') }, { k: 'st', label: t('cStatus') }, { k: 'rating', label: t('cRating'), num: true }, { k: 'pages', label: t('cPages'), num: true }, { k: 'year', label: t('cYear') }, { k: 'read', label: t('cRead'), time: false }, { k: 'added', label: t('cAdded'), time: false }, { k: 'sh', label: t('cShelves') }, { k: 'source', label: t('cSource') }],
        rows: d.books.map((b) => ({ ...b, st: st[b.status] || b.status, sh: b.shelves.join(', ') })), actions: [[t('grCsv'), t('grCsvSub'), (c) => c.save(`Library for import ${ymd(new Date())}.csv`, goodreadsCsv(d.books)), true]] },
      d.books.some((b) => b.review) ? { kind: 'items', title: t('reviews'), items: d.books.filter((b) => b.review).map((b) => ({ title: b.title, sub: `${b.author} · ${'★'.repeat(Math.round(b.rating))}`, text: b.review, meta: [[t('cAuthor'), b.author], [t('cRating'), b.rating || '—'], [t('cRead'), b.read ? ymd(b.read) : '—']] })) } : null,
    ] };
  } });
