import { inflateSync } from './vendor/fflate.js';
import { el, saveTo } from './vendor/appkit.js';
import { startApp, VIEW_CSS } from './vendor/appshell.js';
import { fileSet } from './src/lazyzip.js';
import { postFileKind, readPosts, mergePosts, yearsOf, resolver, layoutBook, pdfOfJpegs, imgSize, wrap } from './src/metaposts.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop your Facebook or Instagram download (zip files or folder) here', sub: 'Your own posts, text and photos, year by year, as a printable PDF book. Everything stays on this PC.',
    chooseFile: 'Choose zip files', hint: 'Accounts Center › Your information and permissions › Download your information. Choose “Posts” (or everything), the format JSON and media quality “High”. Choose all the zip parts together.',
    tag: 'Works with Facebook and Instagram downloads. The PDF can be printed at home or by any print shop.', none: 'No posts were found. Choose the zip files of your download in the JSON format (the HTML format has no post list).',
    source: 'Posts from', both: 'Facebook and Instagram', facebook: 'Facebook', instagram: 'Instagram', year: 'Year', allYears: 'All years', size: 'Page size', a4: 'A4', letter: 'Letter', s6x9: '6 × 9 in (book)',
    layout: 'Layout', flow: 'One after another', page: 'One post per page', grid: 'Big photos', captions: 'Photo captions', places: 'Places', title: 'Book title', titleDef: 'My posts {a}–{b}', titleOne: 'My posts {a}',
    posts: '{n} posts · {p} photos', pages: '{n} pages', make: 'Make the PDF', making: 'Making page {i} of {n}…', morePages: 'Show more pages', videoNote: 'Videos can’t be printed: the book shows their file names.',
    freeNote: 'Free version: preview any year and make the PDF of one year at a time. The full version makes one book of all your years, with page sizes, layouts and captions to choose.',
    proTitle: 'Postbook full version', proBody: 'Make one PDF book of all your years, and choose the page size (A4, Letter, 6 × 9), the layout, captions and places.',
  },
  ja: {
    drop: 'Facebook・Instagram のダウンロード（zip ファイルかフォルダー）をここにドラッグ', sub: '自分の投稿（文章と写真）を年ごとに、印刷できる PDF の本に。すべてこの PC の中で動きます。',
    chooseFile: 'zip ファイルを選ぶ', hint: 'アカウントセンター › あなたの情報とアクセス許可 › 個人情報をダウンロード。「投稿」（またはすべて）、形式は JSON、画質は「高」を選んでください。分かれた zip はまとめて選びます。',
    tag: 'Facebook と Instagram のダウンロードに対応。PDF は家のプリンターでも、印刷のお店でも印刷できます。', none: '投稿が見つかりませんでした。JSON 形式のダウンロードの zip を選んでください（HTML 形式には投稿の一覧がありません）。',
    source: '投稿', both: 'Facebook と Instagram', facebook: 'Facebook', instagram: 'Instagram', year: '年', allYears: 'すべての年', size: '用紙', a4: 'A4', letter: 'レター', s6x9: '6 × 9 インチ（本）',
    layout: 'レイアウト', flow: '続けて並べる', page: '1 ページに 1 投稿', grid: '写真を大きく', captions: '写真の説明', places: '場所', title: '本のタイトル', titleDef: '{a}–{b} の投稿', titleOne: '{a} の投稿',
    posts: '{n} 件の投稿 · 写真 {p} 枚', pages: '{n} ページ', make: 'PDF を作る', making: '{n} ページ中 {i} ページ目を作成中…', morePages: 'さらにページを表示', videoNote: '動画は印刷できないため、本にはファイル名を載せます。',
    freeNote: '無料版では、どの年もプレビューでき、PDF は 1 年ずつ作れます。完全版では、すべての年を 1 冊の PDF にでき、用紙・レイアウト・説明の表示も選べます。',
    proTitle: 'Postbook 完全版', proBody: 'すべての年を 1 冊の PDF の本にし、用紙（A4・レター・6×9）・レイアウト・写真の説明・場所の表示を選べます。',
  },
};

let FS = null, find = null, all = [], dims = new Map();
const S = { source: 'both', year: '', size: 'a4', layout: 'flow', captions: true, places: true, title: '', shown: 6 };
const app = startApp({ key: 'postbook', name: 'Postbook', sku: 'postbook_full', storeId: '', version: VERSION, live: false, T,
  async open(list) {
    FS = await fileSet(list, inflateSync);
    const lists = [];
    for (const [p, f] of FS) { const k = postFileKind(p); if (!k) continue; try { lists.push(readPosts(JSON.parse(new TextDecoder().decode(await f.read())), k)); } catch (e) {} }
    all = mergePosts(lists);
    if (!all.length) return false;
    find = resolver([...FS.keys()]); dims = new Map();
    const ys = yearsOf(all);
    Object.assign(S, { source: 'both', year: String(ys[ys.length - 1]), size: /^en-(US|CA)$/i.test(navigator.language) ? 'letter' : 'a4', layout: 'flow', captions: true, places: true, title: '', shown: 6 });
    await render(); return true;
  },
  close() { FS = null; all = []; dims = new Map(); },
});
const { t, lock, badge, toast, nudge, full } = app;
const fmtDate = new Intl.DateTimeFormat(app.LANG === 'ja' ? 'ja-JP' : undefined, { dateStyle: 'full' });
const fam = (f) => f.replace('sans-serif', '"Segoe UI", "Yu Gothic UI", "Meiryo", sans-serif').replace(/(^|[^-])serif/, '$1Georgia, "Yu Mincho", "MS Mincho", serif');
const mctx = document.createElement('canvas').getContext('2d');
const measure = (text, font, width) => { mctx.font = fam(font); return wrap(text, width, (s) => mctx.measureText(s).width); };

function chosen() { return all.filter((p) => (S.source === 'both' || p.source === S.source) && (!S.year || String(p.ts.getFullYear()) === S.year)); }
async function needDims(posts) {
  for (const p of posts) for (const m of p.media) if (m.kind === 'image' && !dims.has(m.uri)) {
    const path = find(m.uri); m.path = path; if (!path) { dims.set(m.uri, null); continue; }
    try { const u = await FS.get(path).read(); dims.set(m.uri, imgSize(u)); } catch (e) { dims.set(m.uri, null); }
  }
}
function book(posts) {
  const ys = yearsOf(posts);
  const title = S.title || (ys.length > 1 ? t('titleDef', { a: ys[0], b: ys[ys.length - 1] }) : t('titleOne', { a: ys[0] }));
  const opt = full() ? S : { ...S, layout: 'flow', captions: true, places: true };
  return layoutBook(posts, { size: opt.size, layout: opt.layout, captions: opt.captions, places: opt.places, title, measure, fmtDate: (d) => fmtDate.format(d), dims: (m) => dims.get(m.uri) || [4, 3] });
}

async function drawPage(b, page, scale) {
  const c = document.createElement('canvas'); c.width = Math.round(b.W * scale); c.height = Math.round(b.H * scale);
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.textBaseline = 'top';
  for (const it of page.items) {
    if (it.t === 'text') {
      g.font = fam(it.font.replace(/(\d+(?:\.\d+)?)px/, (_, n) => `${n * scale}px`)); g.fillStyle = it.color || '#111'; g.textAlign = it.align === 'center' ? 'center' : 'left';
      it.lines.forEach((l, k) => g.fillText(l, it.x * scale, (it.y + k * it.lh) * scale));
    } else if (it.t === 'line') { g.strokeStyle = '#ccc'; g.lineWidth = scale * 0.6; g.beginPath(); g.moveTo(it.x * scale, it.y * scale); g.lineTo((it.x + it.w) * scale, it.y * scale); g.stroke(); }
    else if (it.t === 'img') {
      const path = it.ref.path || find(it.ref.uri);
      let bmp = null; try { if (path) bmp = await createImageBitmap(new Blob([await FS.get(path).read()]), { imageOrientation: 'from-image' }); } catch (e) {}
      if (bmp) { g.drawImage(bmp, it.x * scale, it.y * scale, it.w * scale, it.h * scale); bmp.close(); } else { g.fillStyle = '#eee'; g.fillRect(it.x * scale, it.y * scale, it.w * scale, it.h * scale); }
    }
  }
  return c;
}

async function render() {
  if (!document.getElementById('axCss')) document.head.append(el('style', { id: 'axCss' }, VIEW_CSS + '.pb-pages{display:flex;flex-wrap:wrap;gap:14px;margin-top:12px}.pb-pages canvas{width:260px;height:auto;box-shadow:0 2px 10px rgba(0,0,0,.18);background:#fff;border-radius:2px}'));
  const ys = yearsOf(all.filter((p) => S.source === 'both' || p.source === S.source));
  if (S.year && !ys.includes(+S.year)) S.year = String(ys[ys.length - 1] || '');
  const sel = (key, opts, lockIt) => { const s = el('select', { class: 'ax-in' }, ...opts.map(([v, l]) => el('option', { value: v }, l))); s.value = S[key]; s.onchange = () => { const v = s.value; if (lockIt && lockIt(v) && !full()) { s.value = S[key]; lock(() => { S[key] = v; S.shown = 6; render(); })(); return; } S[key] = v; S.shown = 6; render(); }; return s; };
  const srcs = [...new Set(all.map((p) => p.source))];
  const chk = (key) => { const i = el('input', { type: 'checkbox' }); i.checked = S[key]; i.onchange = () => { if (!full()) { i.checked = S[key]; lock(() => { S[key] = !S[key]; render(); })(); return; } S[key] = i.checked; render(); }; return i; };
  const title = el('input', { class: 'ax-in', placeholder: t('title'), value: S.title, style: 'min-width:220px' }); title.onchange = () => { S.title = title.value; render(); };
  const posts = chosen(); await needDims(posts);
  const b = book(posts);
  const photos = posts.reduce((a, p) => a + p.media.filter((m) => m.kind === 'image').length, 0);
  const hasVideo = posts.some((p) => p.media.some((m) => m.kind === 'video'));
  const pagesBox = el('div', { class: 'pb-pages' });
  document.getElementById('viewer').replaceChildren(...[
    el('div', { class: 'ax-top' }, srcs.length > 1 ? el('label', {}, t('source') + ' ', sel('source', [['both', t('both')], ...srcs.map((s) => [s, t(s)])])) : null,
      el('label', {}, t('year') + ' ', sel('year', [...ys.map((y) => [String(y), String(y)]).reverse(), ['', t('allYears')]], (v) => v === '')),
      el('label', {}, t('size') + ' ', sel('size', [['a4', t('a4')], ['letter', t('letter')], ['6x9', t('s6x9')]], () => true)),
      el('label', {}, t('layout') + ' ', sel('layout', [['flow', t('flow')], ['page', t('page')], ['grid', t('grid')]], () => true)), badge()),
    el('div', { class: 'ax-top' }, el('label', {}, chk('captions'), ' ', t('captions')), el('label', {}, chk('places'), ' ', t('places')), title,
      el('span', { class: 'small', style: 'color:var(--muted)' }, t('posts', { n: posts.length, p: photos }) + ' · ' + t('pages', { n: b.pages.length })), el('span', { class: 'sep' }),
      el('button', { class: 'btn primary', onclick: S.year ? () => makePdf(b, posts) : lock(() => makePdf(b, posts)) }, t('make'), ' ', S.year ? null : badge())),
    full() ? null : el('p', { class: 'note' }, t('freeNote')), hasVideo ? el('p', { class: 'small', style: 'color:var(--muted)' }, t('videoNote')) : null, pagesBox,
    b.pages.length > S.shown ? el('div', { class: 'row', style: 'margin-top:12px' }, el('button', { class: 'btn', onclick: () => { S.shown += 12; render(); } }, t('morePages'))) : null,
  ].filter(Boolean));
  for (const pg of b.pages.slice(0, S.shown)) pagesBox.append(await drawPage(b, pg, 1.2));
}

async function makePdf(b, posts) {
  const out = []; const scale = 150 / 72;
  try {
    for (let i = 0; i < b.pages.length; i++) {
      app.busy(t('making', { i: i + 1, n: b.pages.length }), i / b.pages.length);
      const c = await drawPage(b, b.pages[i], scale);
      const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.86));
      out.push({ w: b.W, h: b.H, jpeg: new Uint8Array(await blob.arrayBuffer()), px: [c.width, c.height] });
      c.width = c.height = 0;
    }
    const ys = yearsOf(posts);
    const name = `Postbook ${ys.length > 1 ? ys[0] + '-' + ys[ys.length - 1] : ys[0]}.pdf`;
    const f = await saveTo(null, name, new Blob([pdfOfJpegs(out, S.title || name.replace(/\.pdf$/, ''))], { type: 'application/pdf' }), new Set());
    app.show('viewer'); toast(t('saved', { f })); nudge.success();
  } catch (e) { app.show('viewer'); toast(t('err', { m: e.message || String(e) })); }
}
