import { zipSync, strToU8 } from './vendor/fflate.js';
import { el, saveTo, safeName, FULL_BADGE } from './vendor/appkit.js';
import { startApp, VIEW_CSS, menuAt } from './vendor/appshell.js';
import { ONENOTE_EXT } from './src/onecore.js';
import { pageBlocks, blocksText, toMarkdown } from './src/onehtml.js';
import { docxBytes } from './src/onedocx.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop OneNote files here (.one, .onepkg) or a notebook folder', sub: 'Read and search your OneNote pages without OneNote or a Microsoft account. Everything stays on this PC.',
    chooseFile: 'Choose files', hint: 'Section files (.one) are in your notebook folder, often Documents › OneNote Notebooks. In OneNote: File › Export › Notebook › OneNote Package (*.onepkg) makes one file of a whole notebook.',
    tag: 'Reads OneNote 2010 – 2016, OneNote for Microsoft 365 and OneNote for Windows 10 files, also downloaded from OneDrive. Password-protected sections can’t be opened.',
    none: 'No OneNote pages were found. Choose .one section files, a .onepkg package or a notebook folder.',
    tocOnly: 'This is only the notebook’s table of contents (.onetoc2). Choose the whole notebook folder (with its .one files) instead.',
    noneRead: 'These files could not be read: {f}. Onepeek reads OneNote 2010 and later. Files from OneNote 2007, password-protected sections and damaged files can’t be opened.',
    someFailed: 'Not read: {f}', readingN: 'Reading {l}… ({i} of {n})', indexing: 'Preparing search…',
    search: 'Search every page…', found: '{n} pages found', pagesN: '{n} pages', sectionsN: '{n} sections', untitled: 'Untitled page',
    created: 'Created {d}', updated: 'changed {d}', attachment: 'Attachment: {f} (click to save)', saveAtt: 'Saved {f}.',
    thisPage: 'This page', thisSection: 'This section ({n} pages)', everything: 'Everything ({n} pages)',
    sPageHtml: 'Web page (.html)', sPageHtmlSub: 'One file with the pictures inside', sPageMd: 'Markdown (.md)', sPageMdSub: 'For Obsidian, Notion and others; pictures in a zip with it', sPageDocx: 'Word (.docx)', sPageDocxSub: 'With pictures and tables', sPrint: 'Print or save as PDF', sPrintSub: 'Opens the print dialog',
    sSecMd: 'Section as Markdown (.zip)', sSecMdSub: 'A file per page, pictures and attachments in _resources', sSecDocx: 'Section as one Word file (.docx)', sSecDocxSub: 'Each page on a new page', sSecHtml: 'Section as web pages (.zip)', sSecHtmlSub: 'Opens in any browser',
    sAllMd: 'Every notebook as Markdown (.zip)', sAllMdSub: 'Folders for notebooks, section groups and sections', sAllDocx: 'Every section as Word (.zip)', sAllDocxSub: 'One .docx per section', sAllHtml: 'Every notebook as web pages (.zip)', sAllHtmlSub: 'With a contents page',
    freeNote: 'Free version: read, search and print every page, and save one page at a time. The full version saves whole sections and notebooks at once as Markdown, Word or web pages.',
    inkNote: 'Handwriting is shown as drawn. Words OneNote recognised in it are found by search.', contents: 'Contents',
    proTitle: 'Onepeek full version', proBody: 'Save whole sections and every notebook at once: as Markdown with pictures and attachments (for Obsidian, Notion and others), as Word files or as web pages.',
  },
  ja: {
    drop: 'OneNote のファイル（.one・.onepkg）かノートブックのフォルダーをここにドラッグ', sub: 'OneNote や Microsoft アカウントがなくても、OneNote のページを読んで探せます。すべてこの PC の中で動きます。',
    chooseFile: 'ファイルを選ぶ', hint: 'セクションのファイル（.one）はノートブックのフォルダー（多くはドキュメント › OneNote ノートブック）にあります。OneNote の「ファイル › エクスポート › ノートブック › OneNote パッケージ（*.onepkg）」でノートブック全体を 1 つのファイルにできます。',
    tag: 'OneNote 2010〜2016・Microsoft 365 の OneNote・Windows 10 版 OneNote のファイルに対応（OneDrive からダウンロードしたものも）。パスワードで保護されたセクションは開けません。',
    none: 'OneNote のページが見つかりませんでした。.one のセクションファイル、.onepkg のパッケージ、またはノートブックのフォルダーを選んでください。',
    tocOnly: 'これはノートブックの目次（.onetoc2）だけです。.one ファイルの入ったノートブックのフォルダーごと選んでください。',
    noneRead: '次のファイルは読めませんでした：{f}。Onepeek は OneNote 2010 以降のファイルに対応しています。OneNote 2007 のファイル、パスワードで保護されたセクション、壊れたファイルは開けません。',
    someFailed: '読めなかったファイル：{f}', readingN: '{l} を読み込み中…（{n} 個中 {i} 個目）', indexing: '検索の準備中…',
    search: 'すべてのページを検索…', found: '{n} ページ見つかりました', pagesN: '{n} ページ', sectionsN: '{n} セクション', untitled: '無題のページ',
    created: '作成 {d}', updated: '更新 {d}', attachment: '添付ファイル：{f}（クリックで保存）', saveAtt: '{f} を保存しました。',
    thisPage: 'このページ', thisSection: 'このセクション（{n} ページ）', everything: 'すべて（{n} ページ）',
    sPageHtml: 'Web ページ（.html）', sPageHtmlSub: '画像も入った 1 つのファイル', sPageMd: 'Markdown（.md）', sPageMdSub: 'Obsidian・Notion など用。画像があれば zip で', sPageDocx: 'Word（.docx）', sPageDocxSub: '画像と表もそのまま', sPrint: '印刷・PDF で保存', sPrintSub: '印刷画面を開きます',
    sSecMd: 'セクションを Markdown で（.zip）', sSecMdSub: '1 ページ 1 ファイル。画像と添付は _resources に', sSecDocx: 'セクションを 1 つの Word に（.docx）', sSecDocxSub: 'ページごとに改ページ', sSecHtml: 'セクションを Web ページで（.zip）', sSecHtmlSub: 'どのブラウザーでも開けます',
    sAllMd: 'すべてのノートブックを Markdown で（.zip）', sAllMdSub: 'ノートブック・セクショングループ・セクションごとのフォルダー', sAllDocx: 'すべてのセクションを Word で（.zip）', sAllDocxSub: '1 セクション 1 つの .docx', sAllHtml: 'すべてのノートブックを Web ページで（.zip）', sAllHtmlSub: '目次のページつき',
    freeNote: '無料版では、すべてのページを読む・探す・印刷することと、1 ページずつの保存ができます。完全版では、セクションやノートブック全体をまとめて Markdown・Word・Web ページで保存できます。',
    inkNote: '手書きは書いたとおりに表示します。OneNote が手書きから読み取った文字は検索できます。', contents: '目次',
    proTitle: 'Onepeek 完全版', proBody: 'セクションやすべてのノートブックをまとめて保存：画像と添付ファイルつきの Markdown（Obsidian・Notion など用）、Word、Web ページで。',
  },
};

let R = null, P = [], urls = new Map();
const S = { cur: 0, q: '' };
const dec = new TextDecoder();
const app = startApp({ key: 'onepeek', name: 'Onepeek', sku: 'onepeek_full', storeId: '', version: VERSION, live: false, T,
  async open(list, sh) {
    const files = list.filter((x) => ONENOTE_EXT.test(x.path)).map((x) => ({ name: x.path, file: x.file }));
    if (!files.length) return false;
    const res = await readAll(files, (p) => sh.busy(t('readingN', { l: p.label || '…', i: Math.min(p.done + 1, p.total), n: p.total }), p.total ? p.done / p.total : 0));
    const failed = res.errors.map((e) => e.file + (e.section ? ' › ' + e.section : ''));
    if (!res.sections.some((s) => s.pages.length)) {
      if (failed.length) { const e = new Error('unreadable'); e.userMessage = t('noneRead', { f: failed.join(', ') }); throw e; }
      if (files.every((f) => /\.onetoc2$/i.test(f.name))) { const e = new Error('toc'); e.userMessage = t('tocOnly'); throw e; }
      return false;
    }
    sh.busy(t('indexing'));
    await new Promise((r) => setTimeout(r, 0));
    close(); R = res; P = [];
    const usedDir = new Set();
    for (const s of R.sections) {
      if (!s.pages.length) continue;
      let dir = [...s.group, s.name].map(safeName).join('/'), k = 2; while (usedDir.has(dir.toLowerCase())) dir = [...s.group, `${s.name} (${k++})`].map(safeName).join('/'); usedDir.add(dir.toLowerCase());
      s.dir = dir; s.prefix = s.pages[0].path.split('/').slice(0, 4).join('/'); // /uK/out/N
      for (const p of s.pages) { const blocks = pageBlocks(parse(p)); P.push({ sec: s, page: p, text: (p.title + '\n' + blocksText(blocks)).toLowerCase(), hasInk: blocks.some((b) => b.type === 'ink') }); }
    }
    if (failed.length) setTimeout(() => app.toast(t('someFailed', { f: failed.join(', ') })), 500);
    Object.assign(S, { cur: 0, q: '' });
    const nbs = [...new Set(R.sections.filter((s) => s.pages.length).map((s) => s.group[0] || s.name))];
    document.getElementById('docname').textContent = nbs.slice(0, 3).join(', ') + (nbs.length > 3 ? ' …' : '');
    render(); return true;
  },
  close,
});
const { t, lock, toast, nudge, full, LANG } = app;
document.getElementById('foot').append(el('span', {}, '·'), el('a', { href: 'vendor/LICENSES.txt', target: '_blank' }, LANG === 'ja' ? 'ライセンス' : 'Licenses'));

function close() { for (const u of urls.values()) URL.revokeObjectURL(u); urls = new Map(); R = null; P = []; }

let worker = null;
function readAll(files, onProgress) {
  return new Promise((resolve, reject) => {
    if (!worker) worker = new Worker(new URL('./src/oneworker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => {
      const m = e.data;
      if (m.progress) onProgress(m.progress);
      else if (m.done) resolve({ ...m.done, files: new Map(m.done.files) });
      else if (m.error) { worker.terminate(); worker = null; reject(new Error(m.error)); }
    };
    worker.onerror = (e) => { worker.terminate(); worker = null; reject(new Error(e.message || 'the reader stopped')); };
    worker.postMessage({ wasmUrl: new URL('./vendor/onepeek_core.wasm', import.meta.url).href, files });
  });
}

const parse = (p) => new DOMParser().parseFromString(dec.decode(R.files.get(p.path)), 'text/html');
const dirOf = (p) => p.slice(0, p.lastIndexOf('/'));
/** Path of a picture or attached file that a page refers to, or null. */
function assetPath(pagePath, src) {
  if (!src || /^[a-z][a-z0-9+.-]*:/i.test(src) || src.startsWith('#')) return null;
  const d = dirOf(pagePath);
  if (R.files.has(d + '/' + src)) return d + '/' + src;
  try { const x = d + '/' + decodeURIComponent(src); if (R.files.has(x)) return x; } catch (e) { /* not encoded */ }
  return null;
}
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml', mp3: 'audio/mpeg', m4a: 'audio/mp4', wav: 'audio/wav', mp4: 'video/mp4', webm: 'video/webm', pdf: 'application/pdf' };
const mimeOf = (p) => MIME[(p.split('.').pop() || '').toLowerCase()] || 'application/octet-stream';
const blobUrl = (p) => { if (!urls.has(p)) urls.set(p, URL.createObjectURL(new Blob([R.files.get(p)], { type: mimeOf(p) }))); return urls.get(p); };
const fileName = (p) => p.split('/').pop();
const stamp = (s) => (s ? new Date(s * 1000).toLocaleString(LANG === 'ja' ? 'ja-JP' : undefined, { dateStyle: 'medium', timeStyle: 'short' }) : '');

// one2html leaves the size and place of the check box and tag icons to the page that shows it
const TAG_CSS = '.container-outline{width:max-content}ul.tagged-list{list-style:none}.note-tag-icon>svg{width:16px;height:16px;left:-22px;top:1px}.note-tag-icon.-large>svg{width:18px;height:18px;left:-24px;top:0}';
const withTagCss = (html) => html.replace('</head>', `<style>${TAG_CSS}</style></head>`);
const PAGE_CSS = TAG_CSS + 'html{background:#fff;color:#000}body{margin:0;min-height:100%;padding:0 0 60px}.op-file{display:inline-block;margin:4px 0;padding:6px 10px;border:1px solid #c9ced6;border-radius:8px;background:#f6f7f9;color:#1d4ed8;font:14px system-ui,sans-serif;text-decoration:none;cursor:pointer}mark{background:#fde68a;color:inherit}@media print{body{padding:0}}';
const CSP = "default-src 'none'; img-src blob: data:; media-src blob:; style-src 'unsafe-inline'; font-src data:";

/** The page as shown in the frame: pictures from memory, attachments as buttons, no outside requests. */
function viewDoc(i) {
  const pg = P[i].page, doc = parse(pg);
  for (const e of doc.querySelectorAll('script,iframe,base,link')) e.remove();
  for (const e of doc.querySelectorAll('embed,object')) {
    const p = assetPath(pg.path, e.getAttribute('src') || e.getAttribute('data'));
    const a = doc.createElement('a'); a.className = 'op-file'; a.textContent = '📎 ' + (p ? fileName(p) : '?');
    if (p) a.setAttribute('data-path', p);
    a.title = t('attachment', { f: p ? fileName(p) : '' }); e.replaceWith(a);
  }
  for (const e of doc.querySelectorAll('[src]')) { const p = assetPath(pg.path, e.getAttribute('src')); if (p) e.setAttribute('src', blobUrl(p)); else e.removeAttribute('src'); }
  for (const a of doc.querySelectorAll('a[href]')) { const h = a.getAttribute('href'); if (/^(https?:|mailto:)/i.test(h)) { a.target = '_blank'; a.rel = 'noopener noreferrer'; } else { a.removeAttribute('href'); a.title = h; } }
  const meta = doc.createElement('meta'); meta.httpEquiv = 'Content-Security-Policy'; meta.content = CSP;
  const st = doc.createElement('style'); st.textContent = PAGE_CSS;
  doc.head.prepend(meta); doc.head.append(st);
  return doc;
}

function matches() { const q = S.q.trim().toLowerCase(); if (!q) return null; const words = q.split(/\s+/); return P.map((x, i) => (words.every((w) => x.text.includes(w)) ? i : -1)).filter((i) => i >= 0); }

function render() {
  if (!document.getElementById('axCss')) document.head.append(el('style', { id: 'axCss' }, VIEW_CSS + `#viewer.op-v{max-width:none;padding:0}.op{display:grid;grid-template-columns:minmax(240px,320px) 1fr;height:calc(100vh - 53px)}
.op-left{border-right:1px solid var(--line);display:flex;flex-direction:column;min-height:0;background:var(--paper)}.op-left .ax-in{margin:10px;width:calc(100% - 20px);box-sizing:border-box}.op-count{margin:0 12px 6px;color:var(--muted);font-size:12.5px}
.op-tree{overflow:auto;flex:1;padding:0 0 20px}.op-tree h4{margin:12px 12px 4px;font-size:12px;color:var(--muted);text-transform:none;font-weight:600;display:flex;gap:6px;align-items:center}.op-tree h4 i{width:10px;height:10px;border-radius:3px;flex:none}
.op-tree button{display:block;width:100%;text-align:left;border:0;background:none;padding:6px 12px;font-size:14px;cursor:pointer;color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.op-tree button:hover{background:var(--hdr)}.op-tree button.on{background:var(--accent-soft);color:var(--accent);font-weight:600}.op-tree button small{display:block;color:var(--muted);font-weight:400;white-space:normal;font-size:12px;max-height:3em;overflow:hidden}
.op-right{display:flex;flex-direction:column;min-width:0;min-height:0}.op-head{display:flex;gap:10px;align-items:center;padding:10px 16px;border-bottom:1px solid var(--line);flex-wrap:wrap}.op-head .tt{flex:1;min-width:0}.op-head h2{margin:0;font-size:17px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.op-head .small{color:var(--muted);font-size:12.5px}
.op-right .note{margin:8px 16px 0}.op-frame{flex:1;border:0;width:100%;background:#fff;min-height:300px}@media (max-width:820px){.op{grid-template-columns:1fr;height:auto}.op-left{max-height:40vh}.op-frame{height:70vh}}`));
  const v = document.getElementById('viewer'); v.classList.add('op-v');
  const q = el('input', { class: 'ax-in', type: 'search', placeholder: t('search'), value: S.q });
  let timer; q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { S.q = q.value; const m = matches(); if (m && m.length && !m.includes(S.cur)) S.cur = m[0]; drawTree(); showPage(S.cur); }, 250); };
  const count = el('p', { class: 'op-count' });
  const tree = el('div', { class: 'op-tree' });
  const head = el('div', { class: 'op-head' });
  const frame = el('iframe', { class: 'op-frame', title: 'page', sandbox: 'allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-modals' });
  const right = el('div', { class: 'op-right' }, head, full() ? null : el('p', { class: 'note' }, t('freeNote')), frame);
  v.replaceChildren(el('div', { class: 'op' }, el('div', { class: 'op-left' }, q, count, tree), right));

  function drawTree() {
    const m = matches(); const set = m ? new Set(m) : null;
    const secs = new Set(P.map((x) => x.sec));
    count.textContent = m ? t('found', { n: m.length }) : `${t('sectionsN', { n: secs.size })} · ${t('pagesN', { n: P.length })}`;
    const kids = []; let last = null;
    P.forEach((x, i) => {
      if (set && !set.has(i)) return;
      if (x.sec !== last) { last = x.sec; kids.push(el('h4', {}, el('i', { style: `background:${x.sec.color || 'var(--line-strong)'}` }), [...x.sec.group, x.sec.name].join(' › '))); }
      const snip = m ? snippet(x.text, S.q) : null;
      kids.push(el('button', { class: i === S.cur ? 'on' : '', style: `padding-left:${12 + 14 * Math.max(0, (x.page.level || 1) - 1)}px`, title: x.page.title, onclick: () => { S.cur = i; drawTree(); showPage(i); } }, x.page.title || t('untitled'), snip ? el('small', {}, snip) : null));
    });
    tree.replaceChildren(...kids);
  }
  function showPage(i) {
    const x = P[i]; if (!x) return;
    const saveBtn = el('button', { class: 'btn', onclick: (e) => saveMenu(e.currentTarget, i) }, t('save') + ' ▾');
    head.replaceChildren(el('div', { class: 'tt' }, el('h2', {}, x.page.title || t('untitled')), el('div', { class: 'small' }, [x.sec.name, x.page.created ? t('created', { d: stamp(x.page.created) }) : '', x.page.updated && x.page.updated !== x.page.created ? t('updated', { d: stamp(x.page.updated) }) : ''].filter(Boolean).join(' · '), x.hasInk ? ' · ' + t('inkNote') : '')), saveBtn);
    frame.onload = () => {
      const d = frame.contentDocument; if (!d) return;
      d.addEventListener('click', (e) => { const a = e.target.closest && e.target.closest('.op-file'); if (a && a.dataset.path) { e.preventDefault(); saveAttachment(a.dataset.path); } });
      if (S.q.trim()) highlight(d, S.q);
    };
    frame.srcdoc = '<!doctype html>' + viewDoc(i).documentElement.outerHTML;
  }
  drawTree(); showPage(S.cur);
  window.__onepeekFrame = frame;
}

function snippet(text, q) {
  const w = q.trim().toLowerCase().split(/\s+/)[0]; const k = text.indexOf(w); if (k < 0) return '';
  const a = Math.max(0, k - 30); return (a ? '…' : '') + text.slice(a, k + w.length + 50).replace(/\s+/g, ' ') + '…';
}
function highlight(doc, q) {
  const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean); if (!words.length) return;
  const walker = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT); const nodes = [];
  while (walker.nextNode()) { const n = walker.currentNode; if (n.parentNode && !/^(STYLE|SCRIPT|TITLE)$/.test(n.parentNode.nodeName) && !n.parentNode.closest('svg')) nodes.push(n); }
  let first = null;
  for (const n of nodes) {
    const low = n.nodeValue.toLowerCase(); let k = -1, w = '';
    for (const x of words) { const j = low.indexOf(x); if (j >= 0 && (k < 0 || j < k)) { k = j; w = x; } }
    if (k < 0) continue;
    const r = doc.createRange(); r.setStart(n, k); r.setEnd(n, k + w.length);
    const mk = doc.createElement('mark'); r.surroundContents(mk); if (!first) first = mk;
  }
  if (first) first.scrollIntoView({ block: 'center' });
}

// ---------- saving ----------
const day = () => new Date().toISOString().slice(0, 10);
async function save(name, blob) { const f = await saveTo(null, name, blob, new Set()); toast(t('saved', { f })); nudge.success(); }
function saveAttachment(p) { saveTo(null, fileName(p), new Blob([R.files.get(p)], { type: mimeOf(p) }), new Set()).then((f) => toast(t('saveAtt', { f }))); }
const secPages = (sec) => P.map((x, i) => [x, i]).filter(([x]) => x.sec === sec).map(([, i]) => i);
const pageFile = (x) => fileName(x.page.path).replace(/\.html$/i, '');

function saveMenu(anchor, i) {
  const x = P[i], sp = secPages(x.sec);
  const L = (k) => t(k) + (full() ? '' : ` (${FULL_BADGE})`);
  menuAt(anchor, [
    [t('sPageMd'), t('sPageMdSub'), () => savePageMd(i)], [t('sPageDocx'), t('sPageDocxSub'), () => savePageDocx(i)], [t('sPageHtml'), t('sPageHtmlSub'), () => savePageHtml(i)], [t('sPrint'), t('sPrintSub'), () => window.__onepeekFrame.contentWindow.print()],
    [L('sSecMd'), t('thisSection', { n: sp.length }) + ' · ' + t('sSecMdSub'), lock(() => saveMd(sp, `${safeName(x.sec.name)} Markdown ${day()}.zip`))],
    [L('sSecDocx'), t('thisSection', { n: sp.length }) + ' · ' + t('sSecDocxSub'), lock(() => save(safeName(x.sec.name) + '.docx', docxOf(sp, x.sec.name)))],
    [L('sSecHtml'), t('thisSection', { n: sp.length }) + ' · ' + t('sSecHtmlSub'), lock(() => saveHtmlTree([x.sec], `${safeName(x.sec.name)} web ${day()}.zip`))],
    [L('sAllMd'), t('everything', { n: P.length }) + ' · ' + t('sAllMdSub'), lock(() => saveMd(P.map((_, k) => k), `Onepeek Markdown ${day()}.zip`))],
    [L('sAllDocx'), t('everything', { n: P.length }) + ' · ' + t('sAllDocxSub'), lock(saveAllDocx)],
    [L('sAllHtml'), t('everything', { n: P.length }) + ' · ' + t('sAllHtmlSub'), lock(() => saveHtmlTree([...new Set(P.map((y) => y.sec))], `Onepeek web ${day()}.zip`))],
  ]);
}

/** Markdown files (and their pictures and attachments) of some pages. Returns { path: bytes }. */
function mdFiles(idx, flat) {
  const out = {}; const used = new Set();
  for (const i of idx) {
    const x = P[i]; const dir = flat ? '' : x.sec.dir + '/';
    const blocks = pageBlocks(parse(x.page));
    const asset = (src) => { const p = assetPath(x.page.path, src); if (!p) return null; out[`${dir}_resources/${fileName(p)}`] = R.files.get(p); return `_resources/${fileName(p)}`; };
    let name = `${dir}${safeName(pageFile(x))}.md`, k = 2; while (used.has(name.toLowerCase())) name = `${dir}${safeName(pageFile(x))} (${k++}).md`; used.add(name.toLowerCase());
    out[name] = strToU8(toMarkdown({ ...x.page, section: x.sec.name, notebook: x.sec.group[0] || '' }, blocks, asset));
  }
  return out;
}
function savePageMd(i) {
  const files = mdFiles([i], true); const names = Object.keys(files);
  if (names.length === 1) return save(names[0], new Blob([files[names[0]]], { type: 'text/markdown' }));
  return save(safeName(pageFile(P[i])) + '.zip', new Blob([zipSync(files, { level: 6 })], { type: 'application/zip' }));
}
function saveMd(idx, name) { return save(name, new Blob([zipSync(mdFiles(idx, false), { level: 6 })], { type: 'application/zip' })); }

function docxOf(idx, title) {
  const pages = idx.map((i) => ({ blocks: pageBlocks(parse(P[i].page)) }));
  const bytes = docxBytes(pages, zipSync, (src, k) => { const p = assetPath(P[idx[k]].page.path, src); return p ? R.files.get(p) : null; }, title);
  return new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}
const savePageDocx = (i) => save(safeName(pageFile(P[i])) + '.docx', docxOf([i], P[i].page.title));
async function saveAllDocx() {
  const files = {}; const used = new Set();
  for (const sec of [...new Set(P.map((x) => x.sec))]) {
    let n = sec.dir + '.docx', k = 2; while (used.has(n.toLowerCase())) n = `${sec.dir} (${k++}).docx`; used.add(n.toLowerCase());
    files[n] = [new Uint8Array(await docxOf(secPages(sec), sec.name).arrayBuffer()), { level: 0 }];
  }
  return save(`Onepeek Word ${day()}.zip`, new Blob([zipSync(files)], { type: 'application/zip' }));
}

/** One page as a single .html file with its pictures inside (data: URLs). */
function savePageHtml(i) {
  const x = P[i], doc = parse(x.page);
  for (const e of doc.querySelectorAll('[src]')) {
    const p = assetPath(x.page.path, e.getAttribute('src'));
    if (p && /^image\//.test(mimeOf(p))) { let s = ''; const u = R.files.get(p); for (let k = 0; k < u.length; k += 0x8000) s += String.fromCharCode.apply(null, u.subarray(k, k + 0x8000)); e.setAttribute('src', `data:${mimeOf(p)};base64,${btoa(s)}`); }
    else if (/^(EMBED|OBJECT|AUDIO|VIDEO)$/.test(e.tagName)) { const s = doc.createElement('p'); s.textContent = '📎 ' + (p ? fileName(p) : e.getAttribute('src')); e.replaceWith(s); }
  }
  return save(safeName(pageFile(x)) + '.html', new Blob(['<!DOCTYPE html>\n' + withTagCss(doc.documentElement.outerHTML)], { type: 'text/html' }));
}
/** The pages as one2html wrote them (pictures and attachments next to them), in folders, with a contents page. */
function saveHtmlTree(secs, name) {
  const files = {}; const links = []; const used = new Set();
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  for (const sec of secs) {
    // keep one2html's own section name (its contents page links to it), inside folders for the notebook and groups
    const oneName = sec.pages[0].path.split('/')[4];
    let base = sec.dir.split('/').slice(0, -1).join('/'); base = base ? base + '/' : '';
    for (let k = 2; used.has((base + oneName).toLowerCase()); k++) base = `${sec.dir.split('/').slice(0, -1).concat(String(k)).join('/')}/`;
    used.add((base + oneName).toLowerCase());
    for (const [p, d] of R.files) if (p.startsWith(sec.prefix + '/')) files[base + p.slice(sec.prefix.length + 1)] = /\.html$/i.test(p) && sec.pages.some((x) => x.path === p) ? strToU8(withTagCss(dec.decode(d))) : d;
    links.push(`<li><a href="${base.split('/').map(encodeURIComponent).join('/')}${encodeURIComponent(oneName)}.html">${esc([...sec.group, sec.name].join(' › '))}</a> (${sec.pages.length})</li>`);
  }
  files['index.html'] = strToU8(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>${esc(t('contents'))}</title><style>body{font:16px system-ui,sans-serif;max-width:760px;margin:40px auto;padding:0 16px}li{margin:6px 0}</style></head><body><h1>${esc(t('contents'))}</h1><ul>${links.join('')}</ul></body></html>`);
  return save(name, new Blob([zipSync(files, { level: 6 })], { type: 'application/zip' }));
}
