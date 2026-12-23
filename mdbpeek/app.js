import { startApp } from './vendor/engine.js';
import { LANG, el } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop an Access database here (.mdb, .accdb)", "sub": "Open Microsoft Access databases without Access: every table and row, attachments, and export to Excel, CSV or SQL. Everything stays on this PC.", "hint": "Access 97 to today. Databases with a password open when you type it.", "tag": "Opens .mdb, .accdb files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save every row of every table as one Excel workbook, CSV files or an SQL script.", "proTitle": "Mdbpeek full version", "proBody": "With the full version you can save every row of every table as one Excel workbook, CSV files or an SQL script."},
  ja: {"drop": "Access のデータベースをここにドラッグ（.mdb・.accdb）", "sub": "Access がなくても .mdb・.accdb のすべての表と行、添付を見て、Excel・CSV・SQL に保存できます。すべてこの PC の中で動きます。", "hint": "Access 97 から今のものまで。パスワードつきのものは、入力すると開けます。", "tag": "対応する形式：.mdb・.accdb", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：すべての表のすべての行を 1 つの Excel・CSV・SQL で保存。", "proTitle": "Mdbpeek 完全版", "proBody": "完全版でできること：すべての表のすべての行を 1 つの Excel・CSV・SQL で保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
/** Password question inside the page (no browser prompt). Gives the text, or null when cancelled. */
const ask = (message) => new Promise((done) => {
  const box = el('input', { class: 'dv-in', type: 'password', autocomplete: 'off', style: 'width:100%;margin:10px 0' });
  const d = el('dialog', { style: 'border:1px solid var(--line);border-radius:14px;padding:18px;max-width:420px;background:var(--paper);color:var(--ink)' });
  const end = (v) => { d.close(); d.remove(); done(v); };
  d.append(el('form', { onsubmit: (e) => { e.preventDefault(); end(box.value); } }, el('p', { style: 'margin:0' }, message), box, el('div', { class: 'row' }, el('button', { class: 'btn primary', type: 'submit' }, 'OK'), el('button', { class: 'btn', type: 'button', onclick: () => end(null) }, L('Cancel', 'キャンセル')))));
  d.addEventListener('cancel', (e) => { e.preventDefault(); end(null); }); document.body.append(d); d.showModal(); box.focus();
});
startApp({ key: 'mdbpeek', name: 'Mdbpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => { ctx.ask = ask; return build(list, L, ctx); } });
