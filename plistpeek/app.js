import { startApp } from './vendor/engine.js';
import { parse, toXml, toJson } from './src/parse.js';
const T = {
  en: { drop: 'Drop .plist files here (binary or XML), or .webloc / .mobileconfig', sub: 'Read Apple property lists on Windows – binary or XML, including NSKeyedArchiver files – as a searchable tree, and convert them to XML or JSON.', hint: 'Plist files come from Mac and iPhone backups, app bundles, preferences and .webloc links.', tag: 'Pictures and data stored inside a plist can be opened and saved.', keys: 'Keys', file: 'File', key: 'Key', path: 'Path', kind: 'Type', value: 'Value', format: 'Format', bin: 'binary', xml: 'XML', size: 'Size', archived: 'NSKeyedArchiver (shown resolved)', link: 'Link in .webloc', xmlOut: 'This file as XML plist (.plist)', jsonOut: 'This file as JSON (.json)', allXml: 'Every file as XML plist (.zip)', allJson: 'Every file as JSON (.zip)', dataOut: 'Data stored in the plist', open: 'Open the selected data',
    freeNote: 'Free version: read every plist and convert one file at a time. The full version converts every open file at once and saves every table row.', proTitle: 'Plistpeek full version', proBody: 'Convert every open plist to XML or JSON at once and save every key as CSV or Excel.' },
  ja: { drop: '.plist のファイル（バイナリーか XML）や .webloc・.mobileconfig をここにドラッグ', sub: 'Apple のプロパティリストを Windows で読みます。バイナリーも XML も、NSKeyedArchiver のファイルも、検索できる木の形で見て、XML や JSON に変換できます。', hint: 'plist は Mac や iPhone のバックアップ、アプリの中身、設定、.webloc のリンクなどに入っています。', tag: 'plist の中にしまわれた画像やデータも開いて保存できます。', keys: 'キー', file: 'ファイル', key: 'キー', path: 'パス', kind: '型', value: '値', format: '形式', bin: 'バイナリー', xml: 'XML', size: '大きさ', archived: 'NSKeyedArchiver（読み解いて表示）', link: '.webloc のリンク', xmlOut: 'このファイルを XML の plist で（.plist）', jsonOut: 'このファイルを JSON で（.json）', allXml: 'すべてのファイルを XML の plist で（.zip）', allJson: 'すべてのファイルを JSON で（.zip）', dataOut: 'plist の中のデータ', open: '選んだデータを開く',
    freeNote: '無料版では、すべての plist を読んで、1 ファイルずつ変換できます。完全版では、開いたすべてのファイルをまとめて変換し、すべての行を保存できます。', proTitle: 'Plistpeek 完全版', proBody: '開いたすべての plist をまとめて XML や JSON に変換し、すべてのキーを CSV・Excel で保存できます。' },
};
startApp({ key: 'plistpeek', name: 'Plistpeek', version: '1.0.0', storeId: '9N041R2TLVNB', live: false, T,
  async parse(list, { t, fmtSize }) {
    const ps = await parse(list); if (!ps) return null;
    const stem = (p) => p.file.replace(/\.[^.]+$/, '');
    const sections = [];
    for (const p of ps) {
      const pre = ps.length > 1 ? p.file + ' · ' : '';
      const acts = [[t('xmlOut'), '', (c) => c.save(stem(p) + '.plist', toXml(p.value), 'application/xml'), false], [t('jsonOut'), '', (c) => c.save(stem(p) + '.json', toJson(p.value), 'application/json'), false], [t('allXml'), '', (c) => c.zipSave('plists XML.zip', ps.map((x) => [stem(x) + '.plist', toXml(x.value)])), true], [t('allJson'), '', (c) => c.zipSave('plists JSON.zip', ps.map((x) => [stem(x) + '.json', toJson(x.value)])), true]];
      sections.push({ kind: 'table', title: pre + t('keys'), cols: [{ k: 'path', label: t('path'), fmt: (v, r) => '\u00a0\u00a0'.repeat(r.depth) + (r.key || '/') }, { k: 'kind', label: t('kind') }, { k: 'value', label: t('value'), wrap: true }, { k: 'full', label: t('path') }], rows: p.rows.map((r) => ({ ...r, full: r.path })), actions: acts, fileName: stem(p) });
      const blobs = p.rows.filter((r) => r.kind === 'data' && r.raw.length);
      if (blobs.length) sections.push({ kind: 'files', title: pre + t('dataOut'), files: blobs.map((r) => ({ name: r.path.replace(/^\//, '').replace(/\//g, ' › ') + (/image\/(png|jpeg|gif)/.test(r.value) ? '.' + r.value.split('/').pop().replace('jpeg', 'jpg') : '.bin'), size: r.raw.length, data: r.raw, type: (r.value.split(' · ')[1] || '') })) });
    }
    sections.push({ kind: 'overview', title: t('overview'), tiles: ps.flatMap((p) => [[p.file, p.binary ? t('bin') : t('xml')], [t('keys'), p.rows.length], [t('size'), fmtSize(p.size)]].concat(p.url ? [[t('link'), p.url]] : [], p.archived ? [[t('format'), t('archived')]] : [])) });
    return { title: ps.map((p) => p.file).join(', '), sections };
  } });
