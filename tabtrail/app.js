import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
const T = {
  en: { drop: 'Drop a Chrome or Edge “History” file, or Takeout History.json, here', sub: 'Open the browsing history of Chrome, Edge, Brave, Vivaldi or Opera from its History file or a Google Takeout, search every visit, see your top sites and save it for Excel.', hint: 'Close the browser first. The file is in %LOCALAPPDATA%\\Google\\Chrome\\User Data\\Default\\History (Edge: …\\Microsoft\\Edge\\User Data\\Default\\History). Or Google Takeout › Chrome › History.json.', tag: 'The file is only read; nothing in the browser is changed.', visits: 'Visits', pages: 'Pages', sites: 'Top sites', downloads: 'Downloads', searches: 'Searches', perDay: 'Visits per day (last 60 days)', hours: 'By hour of day', when: 'When', title: 'Title', url: 'Address', how: 'How', count: 'Visits', typed: 'Typed', last: 'Last visit', file: 'File', size: 'Size', from: 'From page', term: 'Search', span: 'From – to',
    freeNote: 'Free version: search every visit and save up to 100 rows of a table. The full version saves the whole history as CSV or Excel.', proTitle: 'Tabtrail full version', proBody: 'Save the whole history, every page, download and search as CSV or one Excel workbook.' },
  ja: { drop: 'Chrome や Edge の「History」ファイルか、Takeout の History.json をここにドラッグ', sub: 'Chrome・Edge・Brave・Vivaldi・Opera の閲覧履歴を History ファイルや Google Takeout から開き、すべての訪問を検索し、よく見たサイトを確かめて、Excel 用に保存できます。', hint: '先にブラウザーを閉じてください。ファイルの場所：%LOCALAPPDATA%\\Google\\Chrome\\User Data\\Default\\History（Edge は …\\Microsoft\\Edge\\User Data\\Default\\History）。または Google Takeout › Chrome › History.json。', tag: 'ファイルは読むだけで、ブラウザーの中は何も変えません。', visits: '訪問', pages: 'ページ', sites: 'よく見たサイト', downloads: 'ダウンロード', searches: '検索', perDay: '日ごとの訪問（最近 60 日）', hours: '時間帯ごと', when: '日時', title: 'タイトル', url: 'アドレス', how: '開き方', count: '訪問数', typed: '入力', last: '最後の訪問', file: 'ファイル', size: '大きさ', from: '元のページ', term: '検索語', span: '期間',
    freeNote: '無料版では、すべての訪問を検索し、表を 100 行まで保存できます。完全版では、履歴全体を CSV や Excel で保存できます。', proTitle: 'Tabtrail 完全版', proBody: '履歴全体と、すべてのページ・ダウンロード・検索を CSV や 1 つの Excel のブックで保存できます。' },
};
let SQLp = null;
const sql = () => (SQLp ||= window.initSqlJs({ locateFile: (f) => 'vendor/' + f }));
startApp({ key: 'tabtrail', name: 'Tabtrail', version: '1.0.0', storeId: '9NNT6T9MF0R4', live: false, T,
  async parse(list, { t, fmtDate, fmtSize }) {
    const d = await parse(list, { sql }); if (!d) return null;
    return { title: `${d.visits.length} ${t('visits').toLowerCase()}`, sections: [
      { kind: 'overview', title: t('overview'), tiles: [[t('visits'), d.visits.length], [t('pages'), d.urls.length], [t('downloads'), d.downloads.length], [t('searches'), d.searches.length], [t('span'), d.first ? `${fmtDate(d.first, false)} – ${fmtDate(d.last, false)}` : '']], charts: [{ title: t('perDay'), data: d.perDay.map(([k, v]) => [k.slice(5), v]) }, { title: t('hours'), data: d.hours }], lists: [{ title: t('sites'), rows: d.sites }] },
      { kind: 'table', title: t('visits'), cols: [{ k: 'time', label: t('when') }, { k: 'title', label: t('title'), wrap: true }, { k: 'url', label: t('url') }, { k: 'how', label: t('how') }], rows: d.visits },
      { kind: 'table', title: t('pages'), cols: [{ k: 'title', label: t('title'), wrap: true }, { k: 'url', label: t('url') }, { k: 'n', label: t('count'), num: true }, { k: 'typed', label: t('typed'), num: true }, { k: 'last', label: t('last') }], rows: d.urls },
      d.downloads.length && { kind: 'table', title: t('downloads'), cols: [{ k: 'time', label: t('when') }, { k: 'file', label: t('file') }, { k: 'size', label: t('size'), num: true, fmt: (v) => fmtSize(v) }, { k: 'from', label: t('from') }], rows: d.downloads },
      d.searches.length && { kind: 'table', title: t('searches'), cols: [{ k: 'time', label: t('when') }, { k: 'term', label: t('term') }], rows: d.searches },
    ].filter(Boolean) };
  } });
