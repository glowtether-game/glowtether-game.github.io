import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
import { toCsv } from './vendor/util.js';
const T = {
  en: { drop: 'Drop your Google Takeout “My Activity” here (zip, folder or MyActivity.json)', sub: 'See what you searched for, month by month, at what hours, and the words you search most.', hint: 'takeout.google.com › My Activity (JSON or HTML). Choose “Search” or every product.', tag: 'Reads My Activity in JSON or HTML, in English, Japanese and other languages.', searches: 'Searches', visits: 'Pages visited', months: 'Months', products: 'Products', perMonth: 'Searches by month', perHour: 'Searches by hour of the day', perDay: 'Searches by weekday', top: 'Searched most often', words: 'Most used words', all: 'Every entry', cTime: 'Time', cKind: 'Kind', cText: 'Search or page', cProduct: 'Product', cUrl: 'Link', search: 'search', visit: 'visit', other: 'other', wordsCsv: 'Word counts (.csv)', wordsCsvSub: 'Every word and how often you used it',
    freeNote: 'Free version: every chart and list, saving up to 100 entries at a time. The full version saves everything, the Excel workbook and the word counts.',
    proTitle: 'Searchlog full version', proBody: 'Save every search and visit as CSV or an Excel workbook, and every word with its count.' },
  ja: { drop: 'Google Takeout の「マイ アクティビティ」をここにドラッグ（zip・フォルダー・MyActivity.json）', sub: '何を検索したかを月ごと・時間帯ごとに見て、よく使う言葉もわかります。', hint: 'takeout.google.com › マイ アクティビティ（JSON か HTML）。「検索」かすべてのサービスを選んでください。', tag: 'マイ アクティビティの JSON と HTML に、日本語・英語などで対応しています。', searches: '検索', visits: '開いたページ', months: 'か月', products: 'サービス', perMonth: '月ごとの検索数', perHour: '時間帯ごとの検索数', perDay: '曜日ごとの検索数', top: 'よく検索した言葉', words: 'よく使った単語', all: 'すべての記録', cTime: '日時', cKind: '種類', cText: '検索語・ページ', cProduct: 'サービス', cUrl: 'リンク', search: '検索', visit: 'アクセス', other: 'その他', wordsCsv: '単語の回数（.csv）', wordsCsvSub: 'すべての単語と使った回数',
    freeNote: '無料版では、すべてのグラフと一覧を見られ、一度に 100 件まで保存できます。完全版では、すべての保存、Excel のブック、単語の回数の保存ができます。',
    proTitle: 'Searchlog 完全版', proBody: 'すべての検索とアクセスを CSV や Excel のブックで、すべての単語を回数つきで保存できます。' },
};
startApp({ key: 'searchlog', name: 'Searchlog', version: '1.0.0', storeId: '9N5H09GNWMWC', live: false, T, free: { rows: 100 },
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null;
    return { title: `${d.searches.length} ${t('searches').toLowerCase()}`, sections: [
      { kind: 'overview', title: t('overview'), tiles: [[t('searches'), d.searches.length], [t('visits'), d.items.filter((e) => e.kind === 'visit').length], [t('months'), d.perMonth.length], [t('products'), d.products.length]],
        charts: [{ title: t('perMonth'), data: d.perMonth.map(([k, v]) => [k.slice(2), v]) }, { title: t('perHour'), data: d.perHour }, { title: t('perDay'), data: d.perDay }], lists: [{ title: t('top'), rows: d.top }, { title: t('words'), rows: d.words }],
        actions: [[t('wordsCsv'), t('wordsCsvSub'), (c) => { const m = new Map(); for (const s of d.searches) for (const w of s.text.toLowerCase().split(/[\s,.!?"'()]+/)) if (w.length > 1) m.set(w, (m.get(w) || 0) + 1); c.save('Search words.csv', toCsv([['word', 'count'], ...[...m].sort((a, b) => b[1] - a[1])])); }, true]] },
      { kind: 'table', title: t('all'), cols: [{ k: 'time', label: t('cTime') }, { k: 'k', label: t('cKind') }, { k: 'text', label: t('cText') }, { k: 'product', label: t('cProduct') }, { k: 'url', label: t('cUrl') }], rows: d.items.map((e) => ({ ...e, k: t(e.kind) })) },
    ] };
  } });
