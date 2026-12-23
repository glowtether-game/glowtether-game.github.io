import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
const T = {
  en: { drop: 'Drop your Netflix data download (.zip) or ViewingActivity.csv here', sub: 'See how many hours you watched each year, your top shows, the hours of the day and every profile.', hint: 'Netflix: Account › Security & privacy › Personal information › Download (takes up to 30 days). The simple “Viewing activity” download (NetflixViewingHistory.csv) also works, with fewer numbers.', tag: 'Hours come from the time Netflix recorded for each view. Trailers and previews are left out.', hours: 'Hours watched', views: 'Views', titles: 'Shows and films', profiles: 'Profiles', perYear: 'By year', perMonth: 'By month (last 24)', perHour: 'By hour of the day', shows: 'Top shows and films', devices: 'Devices', simple: 'This is the simple viewing history: counts are views, not hours.', all: 'Every view', cDate: 'Started', cProfile: 'Profile', cTitle: 'Title', cShow: 'Show', cMin: 'Minutes', cDevice: 'Device', cCountry: 'Country',
    freeNote: 'Free version: every chart and list, saving up to 100 views at a time. The full version saves every view as CSV or an Excel workbook.',
    proTitle: 'Bingelog full version', proBody: 'Save every view with its minutes, show, profile and device as CSV or an Excel workbook.' },
  ja: { drop: 'Netflix のデータのダウンロード（.zip）か ViewingActivity.csv をここにドラッグ', sub: '年ごとの視聴時間、よく見た作品、見た時間帯、プロフィールごとの時間がわかります。', hint: 'Netflix：アカウント › セキュリティとプライバシー › 個人情報 › ダウンロード（最大 30 日かかります）。簡単な「視聴履歴」のダウンロード（NetflixViewingHistory.csv）も読めますが、数字は少なくなります。', tag: '時間は Netflix が記録した各回の視聴時間です。予告編やプレビューは除きます。', hours: '視聴時間', views: '視聴回数', titles: '作品数', profiles: 'プロフィール', perYear: '年ごと', perMonth: '月ごと（最近 24 か月）', perHour: '時間帯ごと', shows: 'よく見た作品', devices: '機器', simple: 'これは簡単な視聴履歴のため、数は時間ではなく回数です。', all: 'すべての視聴', cDate: '開始', cProfile: 'プロフィール', cTitle: 'タイトル', cShow: '作品', cMin: '分', cDevice: '機器', cCountry: '国',
    freeNote: '無料版では、すべてのグラフと一覧を見られ、一度に 100 件まで保存できます。完全版では、すべての視聴を CSV や Excel のブックで保存できます。',
    proTitle: 'Bingelog 完全版', proBody: 'すべての視聴を、分・作品・プロフィール・機器つきで CSV や Excel のブックに保存できます。' },
};
startApp({ key: 'bingelog', name: 'Bingelog', version: '1.0.0', storeId: '9PLJJ450SVPM', live: false, T, free: { rows: 100 },
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null; const h = (v) => Math.round(v * 10) / 10;
    return { title: `${d.views.length} ${t('views').toLowerCase()}`, sections: [
      { kind: 'overview', title: t('overview'), notes: d.full ? null : [t('simple')], tiles: [d.full ? [t('hours'), h(d.totalHours)] : null, [t('views'), d.views.length], [t('titles'), new Set(d.views.map((v) => v.show || v.title)).size], d.full ? [t('profiles'), d.profiles.length] : null].filter(Boolean),
        charts: [{ title: t('perYear'), data: d.perYear.map(([k, v]) => [k, h(v)]) }, { title: t('perMonth'), data: d.perMonth.map(([k, v]) => [k.slice(2), h(v)]) }, { title: t('perHour'), data: d.perHour.map(([k, v]) => [k, h(v)]) }],
        lists: [{ title: t('shows'), rows: d.shows.map(([k, v]) => [k, h(v)]) }, d.full ? { title: t('profiles'), rows: d.profiles.map(([k, v]) => [k, h(v)]) } : null, d.full ? { title: t('devices'), rows: d.devices.map(([k, v]) => [k, h(v)]) } : null].filter(Boolean) },
      { kind: 'table', title: t('all'), cols: [{ k: 'start', label: t('cDate') }, { k: 'profile', label: t('cProfile') }, { k: 'title', label: t('cTitle') }, { k: 'show', label: t('cShow') }, { k: 'min', label: t('cMin'), num: true }, { k: 'device', label: t('cDevice') }, { k: 'country', label: t('cCountry') }], rows: d.views.map((v) => ({ ...v, min: d.full ? Math.round(v.sec / 6) / 10 : '' })) },
    ] };
  } });
