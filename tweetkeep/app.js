import { inflateSync } from './vendor/fflate.js';
import { ZipOut, pickOutputFolder } from './vendor/zipout.js';
import { el, saveTo, csvBlob, safeName } from './vendor/appkit.js';
import { startApp, VIEW_CSS, menuAt } from './vendor/appshell.js';
import { fileSet } from './src/lazyzip.js';
import { parseArchive, kindOf, threads, filterPosts, mediaIndex, mediaFor, postRows, postsMarkdown, stamp } from './src/xarchive.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop your X (Twitter) archive zip or folder here', sub: 'Your posts, replies, likes and messages, with photos, ready to search. Everything stays on this PC.',
    chooseFile: 'Choose the archive zip', hint: 'On X: Settings › Your account › Download an archive of your data. X emails you when the zip is ready (about a day).',
    tag: 'Opens the zip as it is (also split archives). Nothing is sent to X.', none: 'No posts were found. Choose the zip that X sent you (it holds a “data” folder with tweets.js).',
    posts: 'Posts', replies: 'Replies', reposts: 'Reposts', likes: 'Likes', messages: 'Messages', threadsT: 'Threads', search: 'Search…', year: 'Year', allYears: 'All years', withMedia: 'With photos or videos',
    shown: '{n} of {t}', likesN: '♥ {n}', repostsN: '↻ {n}', openX: 'Open on X', replyTo: 'Reply to @{u}', repost: 'Repost', you: 'You', nobody: 'No messages in this archive.',
    saveCsv: 'Table for Excel (.csv)', saveCsvSub: 'The posts shown, with date, likes and links', saveMd: 'Markdown with photos (.zip)', saveMdSub: 'One file per year, for Obsidian or Notion',
    savePrint: 'Print or save as PDF', savePrintSub: 'The posts shown, in the print dialog', saveMedia: 'All photos and videos (.zip)', saveMediaSub: 'Named by date', saveDms: 'Messages as text (.txt)', saveDmsSub: 'Every conversation',
    likeNote: 'X keeps no date for likes.', threadNote: 'Your posts that reply to your own posts, put together in order.', missing: 'not in the archive',
    proTitle: 'Tweetkeep full version', proBody: 'Save your posts as a table for Excel, as Markdown with photos or as PDF, save all photos and videos by date, see your threads put together, and save your messages.',
  },
  ja: {
    drop: 'X（Twitter）のアーカイブの zip かフォルダーをここにドラッグ', sub: 'ポスト・返信・いいね・メッセージを写真つきで、探しやすく。すべてこの PC の中で動きます。',
    chooseFile: 'アーカイブの zip を選ぶ', hint: 'X で：設定 › アカウント › データのアーカイブをダウンロード。zip ができるとメールで知らせが届きます（1 日ほど）。',
    tag: 'zip のまま開けます（分かれたアーカイブも）。X には何も送りません。', none: 'ポストが見つかりませんでした。X から届いた zip（tweets.js の入った「data」フォルダーがあるもの）を選んでください。',
    posts: 'ポスト', replies: '返信', reposts: 'リポスト', likes: 'いいね', messages: 'メッセージ', threadsT: 'スレッド', search: '検索…', year: '年', allYears: 'すべての年', withMedia: '写真・動画つき',
    shown: '{t} 件中 {n} 件', likesN: '♥ {n}', repostsN: '↻ {n}', openX: 'X で開く', replyTo: '@{u} への返信', repost: 'リポスト', you: '自分', nobody: 'このアーカイブにはメッセージがありません。',
    saveCsv: 'Excel 用の表（.csv）', saveCsvSub: '表示中のポスト（日付・いいね数・リンクつき）', saveMd: '写真つき Markdown（.zip）', saveMdSub: '年ごとに 1 ファイル。Obsidian・Notion 用',
    savePrint: '印刷・PDF で保存', savePrintSub: '表示中のポストを印刷画面で', saveMedia: '写真と動画をまとめて（.zip）', saveMediaSub: '日付の名前で', saveDms: 'メッセージをテキストで（.txt）', saveDmsSub: 'すべての会話',
    likeNote: 'X はいいねの日付を残していません。', threadNote: '自分のポストに自分で返信したものを、順番につなげて表示します。', missing: 'アーカイブに入っていません',
    proTitle: 'Tweetkeep 完全版', proBody: 'ポストを Excel 用の表・写真つき Markdown・PDF で保存、写真と動画を日付ごとに保存、スレッドのつなげ表示、メッセージの保存ができます。',
  },
};

let A = null, files = null, media = null, dmMedia = null, urls = new Map();
const S = { tab: 'posts', q: '', year: '', media: false, shown: 100, conv: 0 };
const KINDS = { posts: ['post', 'thread'], replies: ['reply'], reposts: ['repost'] };

const app = startApp({ key: 'tweetkeep', name: 'Tweetkeep', sku: 'tweetkeep_full', storeId: '', version: VERSION, live: false, T,
  async open(list, sh) {
    files = await fileSet(list, inflateSync);
    const data = new Map(); for (const [p, f] of files) if (kindOf(p) && /(^|\/)data\/[^/]+\.js$/.test(p)) data.set(p, new TextDecoder().decode(await f.read()));
    A = parseArchive(data);
    if (!A.posts.length && !A.dms.length && !A.likes.length) return false;
    const names = [...files.keys()]; media = mediaIndex(names, 'tweets_media'); dmMedia = mediaIndex(names, 'direct_messages_media');
    Object.assign(S, { tab: 'posts', q: '', year: '', media: false, shown: 100, conv: 0 });
    document.getElementById('docname').textContent = A.account ? `@${A.account.username}` : '';
    render(); return true;
  },
  close() { for (const u of urls.values()) URL.revokeObjectURL(u); urls = new Map(); A = null; files = null; },
});
const { t, lock, badge, toast, nudge, full } = app;

async function urlOf(path, type) { if (!path) return null; if (urls.has(path)) return urls.get(path); const b = new Blob([await files.get(path).read()], { type }); const u = URL.createObjectURL(b); urls.set(path, u); return u; }
const mime = (p) => (/\.png$/i.test(p) ? 'image/png' : /\.gif$/i.test(p) ? 'image/gif' : /\.mp4$/i.test(p) ? 'video/mp4' : 'image/jpeg');
const fmt = new Intl.DateTimeFormat(app.LANG === 'ja' ? 'ja-JP' : undefined, { dateStyle: 'medium', timeStyle: 'short' });

function postCard(p) {
  const head = el('div', { class: 'tk-h' }, el('b', {}, fmt.format(p.ts)), p.kind === 'reply' ? el('span', {}, t('replyTo', { u: p.replyName })) : p.kind === 'repost' ? el('span', {}, t('repost')) : null,
    el('span', { class: 'sep' }), el('span', {}, t('likesN', { n: p.likes })), el('span', {}, t('repostsN', { n: p.reposts })),
    el('a', { href: `https://x.com/${A.account?.username || 'i'}/status/${p.id}`, target: '_blank', rel: 'noopener' }, t('openX')));
  const box = el('div', { class: 'tk-m' });
  const used = new Set();
  for (const m of p.media) {
    const path = mediaFor(media, p.id, m, used); if (path) used.add(path);
    if (!path) { box.append(el('span', { class: 'tk-miss' }, `${m.name} — ${t('missing')}`)); continue; }
    if (/\.(jpe?g|png|gif|webp)$/i.test(path)) { const img = el('img', { alt: '', loading: 'lazy' }); urlOf(path, mime(path)).then((u) => { img.src = u; }); box.append(img); }
    else { const v = el('video', { controls: true, preload: 'none' }); urlOf(path, mime(path)).then((u) => { v.src = u; }); box.append(v); }
  }
  return el('article', { class: 'tk-p' }, head, el('div', { class: 'tk-t' }, p.text), p.media.length ? box : null);
}

function render() {
  if (!document.getElementById('tkCss')) document.head.append(el('style', { id: 'tkCss' }, VIEW_CSS + `.tk-p{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:10px 14px;margin:0 0 10px;max-width:760px}
  .tk-h{display:flex;gap:10px;flex-wrap:wrap;font-size:13px;color:var(--muted)}.tk-h b{color:var(--ink)}.tk-h .sep{flex:1}.tk-t{white-space:pre-wrap;margin:6px 0;overflow-wrap:anywhere}
  .tk-m{display:flex;gap:6px;flex-wrap:wrap}.tk-m img,.tk-m video{max-height:260px;max-width:100%;border-radius:8px;background:var(--hdr)}.tk-miss{font-size:12px;color:var(--muted)}
  .tk-dm{display:grid;grid-template-columns:240px 1fr;gap:12px}.tk-dm ul{list-style:none;margin:0;padding:0}.tk-dm li{padding:8px;border-radius:8px;cursor:pointer}.tk-dm li.on{background:var(--accent-soft)}
  .tk-b{max-width:70%;padding:6px 10px;border-radius:12px;background:var(--hdr);margin:4px 0;white-space:pre-wrap}.tk-b.me{margin-left:auto;background:var(--accent-soft)}.tk-b small{display:block;color:var(--muted);font-size:11px}
  @media print{.ax-top,.tk-h a,.tk-more{display:none!important}.tk-p{break-inside:avoid;border-color:#ccc}}`));
  const counts = { posts: 0, replies: 0, reposts: 0 }; for (const p of A.posts) for (const [k, v] of Object.entries(KINDS)) if (v.includes(p.kind)) counts[k]++;
  const th = threads(A.posts);
  const tabs = [['posts', `${t('posts')} ${counts.posts}`], ['replies', `${t('replies')} ${counts.replies}`], ['reposts', `${t('reposts')} ${counts.reposts}`], ['likes', `${t('likes')} ${A.likes.length}`], ['messages', `${t('messages')} ${A.dms.length}`], ['threads', `${t('threadsT')} ${th.length}`]];
  const tabBar = el('div', { class: 'tabs', role: 'tablist' }, ...tabs.map(([k, l]) => el('button', { class: 'tab', role: 'tab', 'aria-selected': String(S.tab === k), onclick: k === 'threads' ? lock(() => { S.tab = k; render(); }) : () => { S.tab = k; S.shown = 100; render(); } }, l, k === 'threads' ? badge() : null)));
  const years = [...new Set(A.posts.map((p) => p.ts.getFullYear()))].sort((a, b) => b - a);
  const q = el('input', { class: 'ax-in', type: 'search', placeholder: t('search'), value: S.q }); let timer;
  q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { S.q = q.value; S.shown = 100; drawList(); }, 250); };
  const ySel = el('select', { class: 'ax-in', onchange: () => { S.year = ySel.value; S.shown = 100; drawList(); } }, el('option', { value: '' }, t('allYears')), ...years.map((y) => el('option', { value: y }, y))); ySel.value = S.year;
  const mBox = el('input', { type: 'checkbox', onchange: () => { S.media = mBox.checked; S.shown = 100; drawList(); } }); mBox.checked = S.media;
  const saveBtn = el('button', { class: 'btn', onclick: (e) => menuAt(e.currentTarget, [
    [t('saveCsv'), t('saveCsvSub'), lock(saveCsv)], [t('saveMd'), t('saveMdSub'), lock(saveMd)], [t('savePrint'), t('savePrintSub'), lock(printShown)],
    [t('saveMedia'), t('saveMediaSub'), lock(saveMedia)], A.dms.length ? [t('saveDms'), t('saveDmsSub'), lock(saveDms)] : null]) }, t('save') + ' ▾', ' ', badge());
  const info = el('span', { class: 'small', style: 'color:var(--muted)' });
  const list = el('div', { id: 'tkList' });
  const isPostTab = ['posts', 'replies', 'reposts'].includes(S.tab);
  document.getElementById('viewer').replaceChildren(tabBar, el('div', { class: 'ax-top' }, isPostTab || S.tab === 'likes' ? q : null, isPostTab ? ySel : null, isPostTab ? el('label', { class: 'small' }, mBox, ' ', t('withMedia')) : null, info, el('span', { class: 'sep' }), saveBtn), list);
  function drawList() {
    if (isPostTab) {
      const ps = shownPosts(); info.textContent = t('shown', { n: Math.min(S.shown, ps.length).toLocaleString(), t: ps.length.toLocaleString() });
      list.replaceChildren(...ps.slice(0, S.shown).map(postCard), ps.length > S.shown ? el('div', { class: 'row tk-more' }, el('button', { class: 'btn', onclick: () => { S.shown += 200; drawList(); } }, t('showMore'))) : '');
    } else if (S.tab === 'likes') {
      const qq = S.q.trim().toLowerCase(); const ls = A.likes.filter((l) => !qq || l.text.toLowerCase().includes(qq));
      info.textContent = t('likeNote') + ' ' + t('shown', { n: Math.min(S.shown, ls.length), t: ls.length });
      list.replaceChildren(...ls.slice(0, S.shown).map((l) => el('article', { class: 'tk-p' }, el('div', { class: 'tk-t' }, l.text), el('div', { class: 'tk-h' }, el('span', { class: 'sep' }), l.url ? el('a', { href: l.url, target: '_blank', rel: 'noopener' }, t('openX')) : null))),
        ls.length > S.shown ? el('div', { class: 'row tk-more' }, el('button', { class: 'btn', onclick: () => { S.shown += 200; drawList(); } }, t('showMore'))) : '');
    } else if (S.tab === 'threads') {
      info.textContent = t('threadNote');
      list.replaceChildren(...th.slice(0, S.shown).map((chain) => el('div', { class: 'ax-card', style: 'max-width:790px;margin-bottom:12px' }, ...chain.map(postCard))));
    } else drawDms(list, info);
  }
  drawList();
}
function shownPosts() { return filterPosts(A.posts, { q: S.q, kinds: new Set(KINDS[S.tab] || KINDS.posts), year: S.year, media: S.media }); }

function drawDms(list, info) {
  if (!A.dms.length) { list.replaceChildren(el('p', {}, t('nobody'))); return; }
  const me = A.account ? String(A.account.accountId) : '';
  const c = A.dms[S.conv] || A.dms[0];
  const who = (cv) => [...new Set(cv.messages.map((m) => m.from).filter((x) => x !== me))].map((x) => '#' + x).join(', ') || cv.id;
  const convs = el('ul', {}, ...A.dms.map((cv, i) => el('li', { class: i === S.conv ? 'on' : '', onclick: () => { S.conv = i; drawDms(list, info); } }, el('b', {}, cv.name || who(cv)), el('br'), el('small', {}, `${cv.messages.length} · ${fmt.format(cv.messages[cv.messages.length - 1].ts)}`))));
  const msgs = el('div', {}, ...c.messages.map((m) => {
    const b = el('div', { class: 'tk-b' + (m.from === me ? ' me' : '') }, el('small', {}, `${m.from === me ? t('you') : '#' + m.from} · ${fmt.format(m.ts)}`), m.text);
    for (const n of m.media) { const path = (dmMedia.get(m.id) || []).find((p) => p.endsWith('-' + n)); if (path && /\.(jpe?g|png|gif)$/i.test(path)) { const img = el('img', { alt: '', style: 'max-width:240px;display:block;border-radius:8px;margin-top:4px' }); urlOf(path, mime(path)).then((u) => { img.src = u; }); b.append(img); } }
    return b;
  }));
  info.textContent = '';
  list.replaceChildren(el('div', { class: 'tk-dm' }, convs, msgs));
}

const day = () => new Date().toISOString().slice(0, 10);
async function saveCsv() { const f = await saveTo(null, `Tweetkeep posts ${day()}.csv`, csvBlob(postRows(shownPosts(), A.account?.username)), new Set()); toast(t('saved', { f })); nudge.success(); }
function printShown() { S.shown = Infinity; render(); setTimeout(() => window.print(), 400); }
async function zipOut(label, fill) {
  let dir = null; try { dir = await pickOutputFolder(); } catch (e) { return; }
  const out = new ZipOut(safeName(`Tweetkeep ${label} ${day()}`), dir);
  app.busy(t('reading')); try { await fill(out); const names = await out.close(); toast(t('saved', { f: names.join(', ') })); nudge.success(); } catch (e) { toast(t('err', { m: e.message })); }
  app.show('viewer');
}
async function saveMd() {
  await zipOut('markdown', async (out) => {
    const ps = shownPosts(); const byYear = new Map(); for (const p of ps) { const y = p.ts.getFullYear(); if (!byYear.has(y)) byYear.set(y, []); byYear.get(y).push(p); }
    const done = new Map();
    for (const p of ps) { const used = new Set(); for (const m of p.media) { const path = mediaFor(media, p.id, m, used); if (!path) continue; used.add(path); const rel = 'media/' + path.split('/').pop(); done.set(p.id + m.name, rel); await out.add(rel, await files.get(path).read(), p.ts); } }
    for (const [y, list] of byYear) await out.add(`${y}.md`, new TextEncoder().encode(postsMarkdown(list, `${t('posts')} ${y}`, (p, m) => done.get(p.id + m.name))), new Date());
  });
}
async function saveMedia() {
  await zipOut('media', async (out) => {
    const names = new Set();
    for (const p of [...A.posts].sort((a, b) => a.ts - b.ts)) { const used = new Set(); for (const m of p.media) { const path = mediaFor(media, p.id, m, used); if (!path) continue; used.add(path); let n = stamp(p.ts).replace(/[: ]/g, (c) => (c === ' ' ? '_' : '')) + ' ' + path.split('/').pop(); while (names.has(n)) n = n.replace(/(\.[^.]+)$/, '_$1'); names.add(n); await out.add(n, await files.get(path).read(), p.ts); } }
  });
}
async function saveDms() {
  const me = A.account ? String(A.account.accountId) : '';
  const txt = A.dms.map((c) => `=== ${c.name || c.id} ===\r\n` + c.messages.map((m) => `${stamp(m.ts)} ${m.from === me ? t('you') : '#' + m.from}: ${m.text}${m.media.length ? ' [' + m.media.join(', ') + ']' : ''}`).join('\r\n')).join('\r\n\r\n');
  const f = await saveTo(null, `Tweetkeep messages ${day()}.txt`, new Blob(['\ufeff' + txt + '\r\n'], { type: 'text/plain' }), new Set()); toast(t('saved', { f })); nudge.success();
}
