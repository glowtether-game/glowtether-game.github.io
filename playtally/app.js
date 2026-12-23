import { startApp, fmtMoney } from './vendor/engine.js';
import { parse } from './src/parse.js';
const T = {
  en: { drop: 'Drop your Google Takeout “Google Play Store” here (zip, folder or Purchase History.json)', sub: 'See how much you spent on Google Play: by year, by app or game (in-app items counted under their game), by kind and payment method.', hint: 'takeout.google.com › choose only “Google Play Store” › Export.', tag: 'Reads Purchase History.json (or Order History.json). Refunds are not in the Takeout file.', spent: 'Spent ({c})', buys: 'Paid purchases', freeN: 'Free items', perYear: 'Spent by year ({c})', apps: 'Apps and games you spent most on', types: 'By kind', methods: 'By payment method', all: 'Purchases', cDate: 'Date', cTitle: 'Item', cApp: 'App or game', cType: 'Kind', cPrice: 'Price', cCur: 'Currency', cMethod: 'Payment', cCountry: 'Country', other: 'Other currencies',
    freeNote: 'Free version: every total and list, saving up to 100 purchases at a time. The full version saves everything and the Excel workbook.',
    proTitle: 'Playtally full version', proBody: 'Save every Google Play purchase with its app, price and payment method as CSV or an Excel workbook.' },
  ja: { drop: 'Google Takeout の「Google Play ストア」をここにドラッグ（zip・フォルダー・Purchase History.json）', sub: 'Google Play で使った金額を、年ごと・アプリやゲームごと（アプリ内アイテムはそのゲームに）・種類・支払い方法ごとに見られます。', hint: 'takeout.google.com ›「Google Play ストア」だけを選ぶ › エクスポート。', tag: 'Purchase History.json（または Order History.json）を読みます。返金は Takeout のファイルに入っていません。', spent: '使った金額（{c}）', buys: '有料の購入', freeN: '無料のもの', perYear: '年ごとの金額（{c}）', apps: 'お金を使ったアプリ・ゲーム', types: '種類ごと', methods: '支払い方法ごと', all: '購入', cDate: '日付', cTitle: 'アイテム', cApp: 'アプリ・ゲーム', cType: '種類', cPrice: '価格', cCur: '通貨', cMethod: '支払い', cCountry: '国', other: 'ほかの通貨',
    freeNote: '無料版では、すべての合計と一覧を見られ、一度に 100 件まで保存できます。完全版では、すべての保存と Excel のブックが使えます。',
    proTitle: 'Playtally 完全版', proBody: 'Google Play のすべての購入を、アプリ・価格・支払い方法つきで CSV や Excel のブックに保存できます。' },
};
startApp({ key: 'playtally', name: 'Playtally', version: '1.0.0', storeId: '9PC1966JS31J', live: false, T, free: { rows: 100 },
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null; const c = d.main; const m = (v) => fmtMoney(v, c);
    return { title: `${d.rows.length}`, sections: [
      { kind: 'overview', title: t('overview'), tiles: [[t('spent', { c }), d.total], [t('buys'), d.paid.length], [t('freeN'), d.free], ...d.curs.slice(1, 3).map(([cc, v]) => [t('spent', { c: cc }), v])],
        charts: [{ title: t('perYear', { c }), data: d.perYear, fmt: m }], lists: [{ title: t('apps'), rows: d.apps, fmt: m }, { title: t('types'), rows: d.types, fmt: m }, { title: t('methods'), rows: d.methods, fmt: m }] },
      { kind: 'table', title: t('all'), cols: [{ k: 'date', label: t('cDate') }, { k: 'title', label: t('cTitle') }, { k: 'app', label: t('cApp') }, { k: 'type', label: t('cType') }, { k: 'price', label: t('cPrice'), num: true }, { k: 'cur', label: t('cCur') }, { k: 'method', label: t('cMethod') }, { k: 'country', label: t('cCountry') }], rows: d.rows },
    ] };
  } });
