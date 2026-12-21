import { zipSync } from './vendor/fflate.js';
import { el, saveTo, csvBlob, safeName } from './vendor/appkit.js';
import { startApp, VIEW_CSS, menuAt } from './vendor/appshell.js';
import { parseFile, mergeAccounts, rows, totals, CSV_HEAD, csvRow } from './src/ledger.js';
import { xlsx } from './src/xlsx.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop bank or credit card files here (OFX, QFX, QBO, QIF)', sub: 'See the transactions as a table and save them for Excel. Everything stays on this PC.',
    chooseFile: 'Choose files', hint: 'Download them from your bank’s website (often “Download transactions” › Quicken, QuickBooks, Money or OFX). Several files at once are fine.',
    tag: 'Bank and credit card statements. Investment (brokerage) statements are not read.', none: 'No transactions were found. Choose .ofx, .qfx, .qbo or .qif files from your bank.',
    investment: 'This file is an investment statement, which Ledgerpeek does not read: {f}', account: 'Account', allAccounts: 'All accounts together', from: 'From', to: 'To', search: 'Search payee, memo, category…',
    tDate: 'Date', tAccount: 'Account', tPayee: 'Payee', tMemo: 'Memo', tCat: 'Category', tNum: 'No.', tAmount: 'Amount', moneyIn: 'money in', moneyOut: 'money out', net: 'net', count: 'transactions', balance: 'balance on {d}',
    groups: 'Totals by category (QIF) or payee', gName: 'Category or payee', gIn: 'In', gOut: 'Out', gN: 'Count', shown: '{n} of {t} shown', files: '{n} files',
    saveCsv: 'This account as CSV (.csv)', saveCsvSub: 'For Excel or Google Sheets', saveAllCsv: 'Every file as CSV (.zip)', saveAllCsvSub: 'One CSV per account', saveXlsx: 'Excel workbook (.xlsx)', saveXlsxSub: 'The table shown, with real dates and the totals',
    saveMerged: 'All accounts in one CSV (.csv)', saveMergedSub: 'Repeats from overlapping downloads left out', dupes: 'Left out {n} repeated transactions (in more than one download).',
    freeNote: 'Free version: see every file, and save one account at a time as CSV. The full version puts all accounts together, filters dates, shows totals by category and saves Excel workbooks and all files at once.',
    proTitle: 'Ledgerpeek full version', proBody: 'Put all your accounts in one table (without repeats from overlapping downloads), filter by date, see totals by category or payee, and save Excel workbooks or every file at once.',
  },
  ja: {
    drop: '銀行・クレジットカードのファイル（OFX・QFX・QBO・QIF）をここにドラッグ', sub: '明細を表で見て、Excel 用に保存。すべてこの PC の中で動きます。',
    chooseFile: 'ファイルを選ぶ', hint: '銀行のサイトからダウンロードしてください（「明細のダウンロード」› Quicken・QuickBooks・Money・OFX など）。複数のファイルもまとめて開けます。',
    tag: '銀行口座とクレジットカードの明細に対応しています。証券口座の明細は読みません。', none: '明細が見つかりませんでした。銀行の .ofx・.qfx・.qbo・.qif ファイルを選んでください。',
    investment: 'このファイルは証券口座の明細のため読めません：{f}', account: '口座', allAccounts: 'すべての口座をまとめて', from: '開始日', to: '終了日', search: '支払先・メモ・分類を検索…',
    tDate: '日付', tAccount: '口座', tPayee: '支払先', tMemo: 'メモ', tCat: '分類', tNum: '番号', tAmount: '金額', moneyIn: '入金', moneyOut: '出金', net: '差し引き', count: '件の明細', balance: '{d} の残高',
    groups: '分類（QIF）か支払先ごとの合計', gName: '分類・支払先', gIn: '入金', gOut: '出金', gN: '件数', shown: '{t} 件中 {n} 件を表示', files: '{n} 個のファイル',
    saveCsv: 'この口座を CSV で（.csv）', saveCsvSub: 'Excel・Google スプレッドシート用', saveAllCsv: 'すべてのファイルを CSV で（.zip）', saveAllCsvSub: '口座ごとに 1 つの CSV', saveXlsx: 'Excel のブック（.xlsx）', saveXlsxSub: '表示中の表を、日付と合計つきで',
    saveMerged: 'すべての口座を 1 つの CSV に（.csv）', saveMergedSub: '重なったダウンロードの重複は除きます', dupes: '重複していた {n} 件の明細を除きました（複数のダウンロードに入っていたもの）。',
    freeNote: '無料版では、すべてのファイルを見られて、口座を 1 つずつ CSV で保存できます。完全版では、すべての口座をまとめた表示、日付の絞り込み、分類ごとの合計、Excel のブックとまとめての保存が使えます。',
    proTitle: 'Ledgerpeek 完全版', proBody: 'すべての口座を 1 つの表にまとめ（重なったダウンロードの重複は除く）、日付で絞り込み、分類・支払先ごとの合計、Excel のブックやすべてのファイルのまとめての保存ができます。',
  },
};

let accts = [], merged = [], raw = 0; const S = { acct: 0, from: '', to: '', q: '', shown: 300 };
const app = startApp({ key: 'ledgerpeek', name: 'Ledgerpeek', sku: 'ledgerpeek_full', storeId: '', version: VERSION, live: false, T,
  async open(list) {
    const found = []; const inv = [];
    for (const { file, path } of list) {
      if (!/\.(ofx|qfx|qbo|qif)$/i.test(path)) continue;
      const r = parseFile(path.split('/').pop(), new Uint8Array(await file.arrayBuffer()));
      if (r.investment && !r.accounts.length) inv.push(path.split('/').pop());
      found.push(...r.accounts);
    }
    if (inv.length) setTimeout(() => app.toast(t('investment', { f: inv.join(', ') })), 400);
    if (!found.length) return false;
    accts = found; raw = found.reduce((a, x) => a + x.transactions.length, 0);
    merged = mergeAccounts(found);
    const kept = merged.reduce((a, x) => a + x.transactions.length, 0);
    if (raw > kept && app.full()) setTimeout(() => app.toast(t('dupes', { n: raw - kept })), 600);
    Object.assign(S, { acct: 0, from: '', to: '', q: '', shown: 300 });
    document.getElementById('docname').textContent = t('files', { n: list.length });
    render(); return true;
  },
  close() { accts = []; merged = []; },
});
const { t, lock, badge, toast, nudge, full } = app;
const money = (v, cur) => { try { return new Intl.NumberFormat(app.LANG === 'ja' ? 'ja-JP' : undefined, cur ? { style: 'currency', currency: cur } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v); } catch (e) { return v.toFixed(2); } };
// free: each file's account on its own (as read); full: accounts joined across files, and "all together"
const views = () => (full() ? merged : accts);

function current() {
  const vs = views();
  const sel = S.acct === -1 ? vs : [vs[S.acct] || vs[0]];
  return { sel, list: rows(sel, full() ? { from: S.from, to: S.to, q: S.q } : { q: S.q }) };
}

function render() {
  if (!document.getElementById('axCss')) document.head.append(el('style', { id: 'axCss' }, VIEW_CSS + '.neg{color:var(--warn)}.lp-t td{white-space:nowrap;max-width:320px;overflow:hidden;text-overflow:ellipsis}'));
  if (!full() && S.acct === -1) S.acct = 0;
  const vs = views(); const { sel, list } = current();
  const cur = sel.length === 1 ? sel[0].currency : (new Set(sel.map((a) => a.currency)).size === 1 ? sel[0].currency : '');
  const aSel = el('select', { class: 'ax-in', onchange: () => { const v = +aSel.value; if (v === -1 && !full()) { aSel.value = String(S.acct); lock(() => { S.acct = -1; render(); })(); return; } S.acct = v; S.shown = 300; render(); } },
    ...vs.map((a, i) => el('option', { value: i }, `${a.name}${a.bank ? ' · ' + a.bank : ''} (${a.transactions.length})`)), vs.length > 1 || accts.length > 1 ? el('option', { value: -1 }, t('allAccounts')) : null);
  aSel.value = String(S.acct);
  const dIn = (k) => { const i = el('input', { class: 'ax-in', type: 'date', value: S[k] }); i.onchange = () => { if (!full()) { i.value = ''; lock(() => { S[k] = i.value; render(); })(); return; } S[k] = i.value; render(); }; return i; };
  const q = el('input', { class: 'ax-in', type: 'search', placeholder: t('search'), value: S.q }); let timer; q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { S.q = q.value; S.shown = 300; drawTable(); }, 250); };
  const saveBtn = el('button', { class: 'btn', onclick: (e) => menuAt(e.currentTarget, [
    [t('saveCsv'), t('saveCsvSub'), S.acct === -1 ? lock(saveCsv) : saveCsv], [t('saveXlsx'), t('saveXlsxSub'), lock(saveXlsx)], [t('saveAllCsv'), t('saveAllCsvSub'), lock(saveAllCsv)], vs.length > 1 ? [t('saveMerged'), t('saveMergedSub'), lock(saveMerged)] : null]) }, t('save') + ' ▾');
  const top = el('div', { class: 'ax-top' }, el('label', {}, t('account') + ' ', aSel), el('label', {}, t('from') + ' ', dIn('from')), el('label', {}, t('to') + ' ', dIn('to')), badge(), q, el('span', { class: 'sep' }), saveBtn);
  const box = el('div');
  document.getElementById('viewer').replaceChildren(...[top, full() ? null : el('p', { class: 'note' }, t('freeNote')), box].filter(Boolean));
  function drawTable() {
    const { sel, list } = current(); const tt = totals(list);
    const bal = sel.length === 1 && sel[0].balance != null ? el('li', {}, el('b', {}, money(sel[0].balance, cur)), el('span', {}, t('balance', { d: sel[0].balanceDate }))) : null;
    const showAcct = sel.length > 1;
    box.replaceChildren(
      el('ul', { class: 'stats' }, el('li', {}, el('b', {}, list.length.toLocaleString()), el('span', {}, t('count'))), el('li', {}, el('b', {}, money(tt.in, cur)), el('span', {}, t('moneyIn'))), el('li', {}, el('b', {}, money(tt.out, cur)), el('span', {}, t('moneyOut'))), el('li', {}, el('b', {}, money(tt.net, cur)), el('span', {}, t('net'))), bal),
      el('p', { class: 'small', style: 'color:var(--muted)' }, t('shown', { n: Math.min(S.shown, list.length).toLocaleString(), t: list.length.toLocaleString() })),
      el('div', { class: 'scroller' }, el('table', { class: 'grid lp-t' }, el('tr', { class: 'h' }, ...[t('tDate'), showAcct ? t('tAccount') : null, t('tPayee'), t('tMemo'), t('tCat'), t('tNum'), t('tAmount')].filter(Boolean).map((x) => el('td', {}, x))),
        ...list.slice(0, S.shown).map((r) => el('tr', {}, el('td', {}, r.date), showAcct ? el('td', {}, r.account) : null, el('td', { title: r.payee }, r.payee), el('td', { title: r.memo }, r.memo), el('td', {}, r.category), el('td', {}, r.number), el('td', { class: 'n' + (r.amount < 0 ? ' neg' : '') }, money(r.amount, r.currency || cur)))))),
      list.length > S.shown ? el('div', { class: 'row', style: 'margin-top:8px' }, el('button', { class: 'btn', onclick: () => { S.shown += 1000; drawTable(); } }, t('showMore'))) : '',
      full() ? el('div', { class: 'ax-card', style: 'margin-top:14px' }, el('h3', {}, t('groups')), el('div', { class: 'scroller' }, el('table', { class: 'grid' }, el('tr', { class: 'h' }, ...[t('gName'), t('gIn'), t('gOut'), t('gN')].map((x) => el('td', {}, x))),
        ...tt.groups.slice(0, 200).map((g) => el('tr', {}, el('td', {}, g.name), el('td', { class: 'n' }, money(g.in, cur)), el('td', { class: 'n neg' }, money(g.out, cur)), el('td', { class: 'n' }, String(g.n))))))) : el('div', { class: 'ax-card', style: 'margin-top:14px' }, el('h3', {}, t('groups'), ' ', badge()), el('button', { class: 'btn', onclick: lock(render) }, t('proBuy'))));
  }
  drawTable();
}

const day = () => new Date().toISOString().slice(0, 10);
async function save(name, blob) { const f = await saveTo(null, name, blob, new Set()); toast(t('saved', { f })); nudge.success(); }
const csvOf = (list) => csvBlob([CSV_HEAD, ...list.map(csvRow)]);
function saveCsv() { const { sel, list } = current(); return save(safeName(sel.length === 1 ? sel[0].name : 'All accounts') + '.csv', csvOf(list)); }
function saveMerged() { return save(`Ledgerpeek all accounts ${day()}.csv`, csvOf(rows(merged, { from: S.from, to: S.to, q: S.q }))); }
function saveAllCsv() {
  const files = {}; const used = new Set();
  for (const a of merged) { let n = safeName(`${a.name}${a.bank ? ' ' + a.bank : ''}`) + '.csv'; while (used.has(n)) n = n.replace(/\.csv$/, ' (2).csv'); used.add(n); files[n] = new Uint8Array(new TextEncoder().encode('\ufeff' + [CSV_HEAD, ...rows([a]).map(csvRow)].map((r) => r.map((v) => { const s = String(v ?? ''); return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }).join(',')).join('\r\n') + '\r\n')); }
  return save(`Ledgerpeek CSV ${day()}.zip`, new Blob([zipSync(files)], { type: 'application/zip' }));
}
function saveXlsx() {
  const { list } = current(); const tt = totals(list);
  const sheets = [{ name: 'Transactions', rows: [CSV_HEAD, ...list.map((r) => [r.date, r.account, r.payee, r.memo, r.category, r.number, r.type, r.amount, r.currency || '', r.id])], dateCols: [0] },
    { name: 'Totals', rows: [['category or payee', 'in', 'out', 'count'], ...tt.groups.map((g) => [g.name, g.in, g.out, g.n]), [], ['all', tt.in, tt.out, tt.n]] }];
  return save(`Ledgerpeek ${day()}.xlsx`, new Blob([xlsx(sheets, zipSync)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
}
