import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
import { ymd, toCsv } from './vendor/util.js';
const T = {
  en: { drop: 'Drop your Uber data download (.zip) or trips_data.csv here', sub: 'See every ride, how much you spent each year, your cities and ride types, and a drawing of your routes.', hint: 'Uber: Account › Privacy › Privacy Center › Download your data. The zip has “Rider/trips_data.csv”.', tag: 'Reads the rider trips file of the Uber data download. Uber Eats orders are not read.', trips: 'Completed rides', cancelled: 'Cancelled', spent: 'Spent ({c})', miles: 'Miles', perYear: 'Rides by year', spendYear: 'Spent by year ({c})', cities: 'Cities', products: 'Ride types', all: 'Rides', routes: 'Routes', cReq: 'Requested', cCity: 'City', cType: 'Type', cStatus: 'Status', cFrom: 'From', cTo: 'To', cMiles: 'Miles', cFare: 'Fare', cCur: 'Currency', cMin: 'Minutes', expense: 'Expense report for a date range (.csv)', expenseSub: 'Completed rides with fare, addresses and purpose column',
    freeNote: 'Free version: every ride, chart and route on screen, saving up to 100 rides or 25 routes at a time. The full version saves everything, the Excel workbook and an expense report.',
    proTitle: 'Ridelog full version', proBody: 'Save every ride as CSV or an Excel workbook, routes as GPX or KML, and an expense report with fares and addresses.' },
  ja: { drop: 'Uber のデータのダウンロード（.zip）か trips_data.csv をここにドラッグ', sub: 'すべての乗車、年ごとの支払い額、都市と車種、ルートの図がわかります。', hint: 'Uber：アカウント › プライバシー › プライバシーセンター › データをダウンロード。zip の中に「Rider/trips_data.csv」があります。', tag: 'Uber のデータのダウンロードのうち、乗車の記録を読みます。Uber Eats の注文は読みません。', trips: '完了した乗車', cancelled: 'キャンセル', spent: '支払い（{c}）', miles: 'マイル', perYear: '年ごとの乗車', spendYear: '年ごとの支払い（{c}）', cities: '都市', products: '車種', all: '乗車', routes: 'ルート', cReq: '依頼日時', cCity: '都市', cType: '車種', cStatus: '状態', cFrom: '出発', cTo: '到着', cMiles: 'マイル', cFare: '料金', cCur: '通貨', cMin: '分', expense: '期間の経費レポート（.csv）', expenseSub: '完了した乗車の料金・住所と用途の列',
    freeNote: '無料版では、すべての乗車・グラフ・ルートを見られ、一度に 100 件の乗車か 25 本のルートまで保存できます。完全版では、すべての保存、Excel のブック、経費レポートが使えます。',
    proTitle: 'Ridelog 完全版', proBody: 'すべての乗車を CSV や Excel のブックで、ルートを GPX や KML で、料金と住所の入った経費レポートを保存できます。' },
};
startApp({ key: 'ridelog', name: 'Ridelog', version: '1.0.0', T, free: { rows: 100, points: 25 },
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null; const c = d.main;
    const geo = d.done.filter((x) => isFinite(x.fromLL[0]) && isFinite(x.toLL[0]) && x.fromLL[0] && x.toLL[0]);
    return { title: `${d.done.length} ${t('trips').toLowerCase()}`, sections: [
      { kind: 'overview', title: t('overview'), tiles: [[t('trips'), d.done.length], [t('cancelled'), d.cancelled], ...d.spend.map(([cc, v]) => [t('spent', { c: cc }), v]), [t('miles'), d.miles]],
        charts: [{ title: t('perYear'), data: d.perYear }, { title: t('spendYear', { c }), data: d.spendYear }], lists: [{ title: t('cities'), rows: d.cities }, { title: t('products'), rows: d.products }] },
      { kind: 'table', title: t('all'), cols: [{ k: 'req', label: t('cReq') }, { k: 'city', label: t('cCity') }, { k: 'product', label: t('cType') }, { k: 'status', label: t('cStatus') }, { k: 'from', label: t('cFrom') }, { k: 'to', label: t('cTo') }, { k: 'miles', label: t('cMiles'), num: true }, { k: 'fare', label: t('cFare'), num: true }, { k: 'cur', label: t('cCur') }, { k: 'min', label: t('cMin'), num: true }],
        rows: d.trips.map((x) => ({ ...x, min: x.begin && x.end ? Math.round((x.end - x.begin) / 60000) : '' })),
        actions: [[t('expense'), t('expenseSub'), (cx) => cx.save(`Uber expense report ${ymd(new Date())}.csv`, toCsv([['date', 'time', 'city', 'type', 'from', 'to', 'miles', 'fare', 'currency', 'purpose'], ...d.done.map((x) => [ymd(x.req), x.req.toTimeString().slice(0, 5), x.city, x.product, x.from, x.to, x.miles, x.fare, x.cur, ''])])), true]] },
      geo.length ? { kind: 'map', title: t('routes'), fileName: 'Uber rides', features: geo.map((x) => ({ name: `${ymd(x.req)} ${x.city}`, type: 'LineString', coords: [x.fromLL, x.toLL], props: { from: x.from, to: x.to, fare: x.fare, currency: x.cur } })) } : null,
    ] };
  } });
