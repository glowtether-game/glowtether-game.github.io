import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
const T = {
  en: { drop: 'Drop WARC files (.warc or .warc.gz) here', sub: 'Open WARC web archives from wget, Webrecorder, ArchiveWeb.page or Browsertrix: list every captured page and file, read the pages as text and save the files with their original folders.', hint: 'Large archives take a moment: everything is unpacked on this PC.', tag: 'Pages are shown as text only; nothing from the archive is loaded from the web or run.', caps: 'Captures', pages: 'Pages', files: 'Files', records: 'Records', bytes: 'Size', hosts: 'Hosts', mimes: 'Kinds', statuses: 'HTTP status', types: 'Record types', when: 'Captured', url: 'Address', status: 'Status', type: 'Kind', size: 'Size', title: 'Title',
    freeNote: 'Free version: see everything, read every page, save one file at a time and up to 100 rows of a table. The full version saves every file at once with its folders.', proTitle: 'Warcpeek full version', proBody: 'Save every captured file of the WARC at once, in folders by site and path, and every capture as CSV or Excel.' },
  ja: { drop: 'WARC のファイル（.warc か .warc.gz）をここにドラッグ', sub: 'wget・Webrecorder・ArchiveWeb.page・Browsertrix などの WARC の Web アーカイブを開き、保存されたすべてのページとファイルを一覧にし、ページを文字で読み、ファイルを元のフォルダーの形で保存できます。', hint: '大きなアーカイブは少し時間がかかります。すべてこの PC の中で展開します。', tag: 'ページは文字だけで表示し、アーカイブの中身を Web から読み込んだり動かしたりはしません。', caps: '保存されたもの', pages: 'ページ', files: 'ファイル', records: 'レコード', bytes: '大きさ', hosts: 'ホスト', mimes: '種類', statuses: 'HTTP の状態', types: 'レコードの種類', when: '保存日時', url: 'アドレス', status: '状態', type: '種類', size: '大きさ', title: 'タイトル',
    freeNote: '無料版では、すべてを見て、すべてのページを読み、ファイルを 1 つずつ、表を 100 行まで保存できます。完全版では、すべてのファイルをフォルダーごとまとめて保存できます。', proTitle: 'Warcpeek 完全版', proBody: 'WARC に保存されたすべてのファイルを、サイトとパスごとのフォルダーでまとめて、すべての記録を CSV や Excel で保存できます。' },
};
startApp({ key: 'warcpeek', name: 'Warcpeek', version: '1.0.0', T,
  async parse(list, { t, fmtSize }) {
    const d = await parse(list); if (!d) return null;
    return { title: `${d.caps.length} ${t('caps').toLowerCase()}`, sections: [
      d.pages.length && { kind: 'items', title: t('pages'), items: d.pages.map((p) => ({ title: p.title, sub: p.uri, meta: [[t('url'), p.uri], [t('when'), p.date ? p.date.toISOString().slice(0, 16).replace('T', ' ') : ''], [t('status'), p.status]], text: p.text, file: p.path.replace(/\.html$/, '') })) },
      { kind: 'files', title: t('files'), files: d.unique.map((c) => ({ name: c.path, size: c.size, type: c.mime, data: c.body, date: c.date })) },
      { kind: 'table', title: t('caps'), cols: [{ k: 'date', label: t('when') }, { k: 'status', label: t('status'), num: true }, { k: 'mime', label: t('type') }, { k: 'size', label: t('size'), num: true, fmt: (v) => fmtSize(v) }, { k: 'uri', label: t('url'), wrap: true }], rows: d.caps },
      { kind: 'overview', title: t('overview'), tiles: [[t('records'), d.records], [t('caps'), d.caps.length], [t('pages'), d.pages.length], [t('bytes'), fmtSize(d.bytes)]], lists: [{ title: t('hosts'), rows: d.hosts }, { title: t('mimes'), rows: d.mimes }, { title: t('statuses'), rows: d.statuses }, { title: t('types'), rows: d.types }] },
    ].filter(Boolean) };
  } });
