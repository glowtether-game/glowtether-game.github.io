import { startApp } from './vendor/engine.js';
import { parse, fieldSummary } from './src/parse.js';
const T = {
  en: { drop: 'Drop DBF files here (with their .dbt / .fpt memo files)', sub: 'Open dBase, FoxPro, Visual FoxPro and Clipper tables (.dbf) with memos and the right code page, search the records and save them as CSV or Excel.', hint: 'Drop the .dbf together with its .dbt or .fpt file to see memo fields. Text is read with the table’s code page; you can choose another one.', tag: 'Deleted records are left out but counted.', recs: 'Records', fields: 'Fields', deleted: 'Deleted (left out)', encoding: 'Code page', updated: 'Last updated', name: 'Field', type: 'Type', len: 'Width', dec: 'Decimals', filled: 'Filled', empty: 'Empty', distinct: 'Distinct', file: 'File', reopen: 'Read the text again as',
    freeNote: 'Free version: see every record and save up to 100 rows of a table. The full version saves every record as CSV or one Excel workbook.', proTitle: 'Dbfpeek full version', proBody: 'Save every record of every DBF table as CSV or one Excel workbook, with memo fields.' },
  ja: { drop: 'DBF のファイルをここにドラッグ（.dbt・.fpt のメモのファイルもいっしょに）', sub: 'dBase・FoxPro・Visual FoxPro・Clipper の表（.dbf）を、メモ欄と正しい文字コードで開き、レコードを検索して CSV や Excel で保存できます。', hint: '.dbf といっしょに .dbt や .fpt をドラッグすると、メモ欄も見られます。文字は表の文字コードで読み、別のものに変えることもできます。', tag: '削除済みのレコードは数だけ数えて、表からは除きます。', recs: 'レコード', fields: 'フィールド', deleted: '削除済み（除外）', encoding: '文字コード', updated: '最終更新', name: 'フィールド', type: '型', len: '幅', dec: '小数', filled: '値あり', empty: '空', distinct: '種類', file: 'ファイル', reopen: '文字を読み直す',
    freeNote: '無料版では、すべてのレコードを見て、表を 100 行まで保存できます。完全版では、すべてのレコードを CSV や 1 つの Excel のブックで保存できます。', proTitle: 'Dbfpeek 完全版', proBody: 'すべての DBF の表のすべてのレコードを、メモ欄も含めて CSV や 1 つの Excel のブックで保存できます。' },
};
const ENCS = ['', 'utf-8', 'windows-1252', 'shift_jis', 'gbk', 'big5', 'euc-kr', 'windows-1250', 'windows-1251', 'ibm866', 'ibm437', 'ibm850'];
let last = null; let enc = '';
startApp({ key: 'dbfpeek', name: 'Dbfpeek', version: '1.0.0', storeId: '9NCB1W9563D5', live: false, T,
  async parse(list, { t, el, rerender }) {
    last = list; const ts = await parse(list, { encoding: enc || null }); if (!ts) return null;
    const pick = () => el('label', { class: 'small' }, t('reopen') + ' ', el('select', { class: 'dv-in', onchange: async (e) => { enc = e.target.value; window.__dbfpeek.open(last); } }, ...ENCS.map((x) => el('option', { value: x, selected: x === enc }, x || '—'))));
    const sections = [];
    for (const tb of ts) {
      const pre = ts.length > 1 ? tb.file + ' · ' : '';
      sections.push({ kind: 'table', title: pre + t('recs'), cols: tb.fields.map((f) => ({ k: f.name, label: f.name, num: 'NFIBYO'.includes(f.type), wrap: f.type === 'M' })), rows: tb.rows, tools: [pick], fileName: tb.file.replace(/\.dbf$/i, '') });
      sections.push({ kind: 'table', title: pre + t('fields'), cols: [{ k: 'name', label: t('name') }, { k: 'type', label: t('type') }, { k: 'len', label: t('len'), num: true }, { k: 'dec', label: t('dec'), num: true }, { k: 'filled', label: t('filled'), num: true }, { k: 'empty', label: t('empty'), num: true }, { k: 'distinct', label: t('distinct'), num: true }], rows: fieldSummary(tb) });
    }
    sections.push({ kind: 'overview', title: t('overview'), tiles: ts.flatMap((tb) => [[tb.file, `${tb.rows.length} ${t('recs').toLowerCase()}`], [t('fields'), tb.fields.length], [t('deleted'), tb.deleted], [t('encoding'), tb.encoding], [t('updated'), tb.updated]]) });
    return { title: ts.map((x) => x.file).join(', '), sections };
  } });
