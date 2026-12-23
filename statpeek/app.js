import { startApp } from './vendor/engine.js';
import { parse, labelled, summary } from './src/parse.js';
const T = {
  en: { drop: 'Drop SPSS (.sav, .zsav) or Stata (.dta) files here', sub: 'Open SPSS and Stata data files without SPSS or Stata: see every case with value labels, a summary of each variable, and save the data as CSV or Excel.', hint: 'Several files can be opened at once. Value labels can be shown as codes or as text.', tag: 'Reads SPSS .sav and .zsav, and Stata .dta from version 8 to 18.', data: 'Data', dataL: 'Data with labels', vars: 'Variables', cases: 'Cases', name: 'Name', label: 'Label', type: 'Type', filled: 'Filled', missing: 'Missing', distinct: 'Distinct', min: 'Min', max: 'Max', mean: 'Mean', vlabels: 'Value labels', file: 'File', format: 'Format', docs: 'Notes in the file',
    freeNote: 'Free version: see everything and save up to 100 rows of a table. The full version saves every case as CSV or Excel, with codes or with labels.', proTitle: 'Statpeek full version', proBody: 'Save every case of SPSS and Stata files as CSV or Excel, with codes or with value labels, plus the variable list.' },
  ja: { drop: 'SPSS（.sav・.zsav）や Stata（.dta）のファイルをここにドラッグ', sub: 'SPSS や Stata がなくても、そのデータファイルを開けます。すべてのケースを値ラベルつきで見て、変数ごとのまとめを確かめ、CSV や Excel で保存できます。', hint: '複数のファイルをまとめて開けます。値ラベルはコードのままでも文字でも表示できます。', tag: 'SPSS の .sav と .zsav、Stata の .dta（バージョン 8〜18）を読めます。', data: 'データ', dataL: 'ラベルつきのデータ', vars: '変数', cases: 'ケース', name: '名前', label: 'ラベル', type: '型', filled: '値あり', missing: '欠損', distinct: '種類', min: '最小', max: '最大', mean: '平均', vlabels: '値ラベル', file: 'ファイル', format: '形式', docs: 'ファイルのメモ',
    freeNote: '無料版では、すべて見られて、表を 100 行まで保存できます。完全版では、すべてのケースをコードでもラベルでも CSV・Excel で保存できます。', proTitle: 'Statpeek 完全版', proBody: 'SPSS と Stata のファイルのすべてのケースを、コードでも値ラベルでも CSV・Excel で、変数の一覧も保存できます。' },
};
startApp({ key: 'statpeek', name: 'Statpeek', version: '1.0.0', storeId: '9MVFHDGQLHM4', live: false, T,
  async parse(list, { t }) {
    const ds = await parse(list); if (!ds) return null;
    const sections = [];
    for (const d of ds) {
      const pre = ds.length > 1 ? d.file + ' · ' : '';
      const cols = d.vars.map((v) => ({ k: v.name, label: v.name, num: v.type === 'number', wrap: v.type === 'text' }));
      sections.push({ kind: 'table', title: pre + t('data'), cols, rows: d.rows, fileName: d.file });
      if (d.vars.some((v) => v.labels)) sections.push({ kind: 'table', title: pre + t('dataL'), cols: cols.map((c) => ({ ...c, num: c.num && !d.vars.find((v) => v.name === c.k).labels })), rows: labelled(d) });
      sections.push({ kind: 'table', title: pre + t('vars'), cols: [{ k: 'name', label: t('name') }, { k: 'label', label: t('label'), wrap: true }, { k: 'type', label: t('type') }, { k: 'filled', label: t('filled'), num: true }, { k: 'missing', label: t('missing'), num: true }, { k: 'distinct', label: t('distinct'), num: true }, { k: 'min', label: t('min'), num: true }, { k: 'max', label: t('max'), num: true }, { k: 'mean', label: t('mean'), num: true }, { k: 'labels', label: t('vlabels'), wrap: true }], rows: summary(d) });
    }
    sections.push({ kind: 'overview', title: t('overview'), tiles: ds.flatMap((d) => [[`${d.file}`, `${d.kind}${d.release ? ' ' + d.release : ''}`], [t('cases'), d.rows.length], [t('vars'), d.vars.length]]), notes: ds.filter((d) => d.label || d.docs?.length).map((d) => `${d.file}: ${[d.label, ...(d.docs || [])].filter(Boolean).join(' · ')}`) });
    return { title: ds.map((d) => d.file).join(', '), sections };
  } });
