import { startApp } from './vendor/engine.js';
import { LANG } from './vendor/appkit.js';
import { build } from './src/parse.js';

const T = {
  en: {"drop": "Drop electronic invoices here (.xml, or PDF with XML inside)", "sub": "Read XML invoices as normal invoices, check the sums, and list them all for Excel. Everything stays on this PC.", "hint": "XRechnung, Peppol, ZUGFeRD, Factur-X, FatturaPA and KSeF.", "tag": "Opens .xml, .pdf files.", "freeNote": "Free version: open and search everything, save one item at a time and the first 100 rows of a table. With the full version you can save the list and all invoice lines for Excel, and every invoice as a web page.", "proTitle": "Billpeek full version", "proBody": "With the full version you can save the list and all invoice lines for Excel, and every invoice as a web page."},
  ja: {"drop": "電子請求書をここにドラッグ（.xml、XML 入りの PDF）", "sub": "XML の請求書を普通の請求書の形で読み、合計を確かめ、一覧を Excel に保存します。すべてこの PC の中で動きます。", "hint": "XRechnung・Peppol・ZUGFeRD・Factur-X・FatturaPA・KSeF に対応しています。", "tag": "対応する形式：.xml・.pdf", "freeNote": "無料版では、すべてを開いて検索でき、1 件ずつの保存と、表の最初の 100 行の保存ができます。完全版でできること：一覧と明細の Excel、すべての請求書の Web ページを保存。", "proTitle": "Billpeek 完全版", "proBody": "完全版でできること：一覧と明細の Excel、すべての請求書の Web ページを保存。"},
};
const L = (e, j) => (LANG === 'ja' ? j : e);
startApp({ key: 'billpeek', name: 'Billpeek', version: '1.0.0', storeId: '', live: false, T, free: { rows: 100 }, parse: (list, ctx) => build(list, L, ctx) });
