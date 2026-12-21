// Shared chat viewer for the chat-export apps (WhatsApp, Skype, Telegram, LINE, Discord).
// 12/21 copy: badge says "Full version"; opts.statsPro locks the Summary tab; opts.extraExports adds menu items;
// opts.moreStats(conv) -> element added under the Summary.
// A conversation: { id, name, messages: [{ ts: Date|null, from, text, sys, media: [{ name, kind: 'image'|'video'|'audio'|'file', blob: () => Promise<Blob> }] }] }
// The app gives us: t (text), pro checks and an export saver. Nothing here talks to the network.
import { el, FULL_BADGE } from './appkit.js';

const CSS = `
#chatApp{display:grid;grid-template-columns:minmax(220px,300px) 1fr;height:calc(100vh - 52px);min-height:0}
#chatApp.single{grid-template-columns:1fr}
.cv-convs{border-right:1px solid var(--line);display:flex;flex-direction:column;min-height:0;background:var(--paper)}
#chatApp.single .cv-convs{display:none}
.cv-convs input{margin:10px;padding:7px 10px;border:1px solid var(--line);border-radius:9px;font:inherit;background:var(--bg);color:var(--ink)}
.cv-convs ul{list-style:none;margin:0;padding:0;overflow:auto;flex:1}
.cv-convs li{padding:9px 12px;border-bottom:1px solid var(--line);cursor:pointer;display:flex;flex-direction:column}
.cv-convs li:hover,.cv-convs li.on{background:var(--accent-soft)}
.cv-convs li b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cv-convs li small{color:var(--muted);font-size:12px}
.cv-main{display:flex;flex-direction:column;min-width:0;min-height:0}
.cv-tools{display:flex;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 12px;border-bottom:1px solid var(--line);background:var(--paper)}
.cv-tools input[type=search]{flex:1 1 200px;min-width:0;padding:7px 10px;border:1px solid var(--line);border-radius:9px;font:inherit;background:var(--bg);color:var(--ink)}
.cv-tools input[type=date]{font:inherit;padding:5px 8px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--ink)}
.cv-tools .sep{flex:1}
.cv-hits{font-size:12.5px;color:var(--muted)}
.cv-scroll{flex:1;overflow:auto;padding:14px 18px;background:var(--bg)}
.cv-day{text-align:center;margin:14px 0 8px}
.cv-day span{background:var(--hdr);color:var(--muted);font-size:12px;padding:3px 10px;border-radius:99px}
.cv-m{display:flex;margin:3px 0}
.cv-m.me{justify-content:flex-end}
.cv-b{max-width:min(640px,78%);background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:6px 10px 4px;box-shadow:var(--shadow)}
.cv-m.me .cv-b{background:var(--accent-soft)}
.cv-b .who{font-size:12.5px;font-weight:650;color:var(--accent)}
.cv-b .tx{white-space:pre-wrap;overflow-wrap:anywhere}
.cv-b .tm{font-size:11px;color:var(--muted);text-align:right;margin-top:1px}
.cv-b img,.cv-b video{display:block;max-width:100%;max-height:340px;border-radius:8px;margin:4px 0;cursor:zoom-in;background:var(--hdr)}
.cv-b audio{display:block;max-width:100%;margin:4px 0}
.cv-b .file{display:inline-block;margin:4px 0;font-size:13px}
.cv-sys{text-align:center;color:var(--muted);font-size:12.5px;margin:8px 0}
.cv-m.hit .cv-b{outline:2px solid #f59e0b}
mark{background:#fde68a;color:inherit;border-radius:2px}
.cv-more{text-align:center;margin:8px 0}
.cv-results{list-style:none;margin:0;padding:0;max-height:38vh;overflow:auto;border-bottom:1px solid var(--line);background:var(--paper)}
.cv-results li{padding:7px 14px;border-bottom:1px solid var(--line);cursor:pointer;font-size:13.5px}
.cv-results li:hover{background:var(--accent-soft)}
.cv-results small{color:var(--muted);margin-right:8px}
.cv-gallery{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px}
.cv-gallery figure{margin:0;background:var(--paper);border:1px solid var(--line);border-radius:8px;overflow:hidden}
.cv-gallery img,.cv-gallery video{display:block;width:100%;height:120px;object-fit:cover;cursor:zoom-in;background:var(--hdr)}
.cv-gallery .ph{height:120px;display:flex;align-items:center;justify-content:center;font-size:30px;background:var(--hdr)}
.cv-gallery figcaption{font-size:11px;color:var(--muted);padding:3px 6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cv-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:8px;margin:0 0 12px}
.cv-stats div{background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:10px 12px}
.cv-stats b{display:block;font-size:20px}
.cv-stats span{color:var(--muted);font-size:12.5px}
.lightbox{position:fixed;inset:0;background:rgba(0,0,0,.85);z-index:40;display:flex;align-items:center;justify-content:center;cursor:zoom-out;padding:24px}
.lightbox img,.lightbox video{max-width:100%;max-height:100%;border-radius:4px}
@media (max-width:760px){#chatApp{grid-template-columns:1fr;height:auto}.cv-convs{max-height:30vh}.cv-scroll{max-height:70vh}}
@media print{.bar,.foot,.cv-convs,.cv-tools,.cv-results,.cv-more{display:none!important}#chatApp{display:block;height:auto}.cv-scroll{overflow:visible}.cv-b{box-shadow:none}}
`;

const PAGE = 400;
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
export const stampOf = (d) => (d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}` : '');
const dayKey = (d) => (d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` : '');

/** Text with links and highlights, as DOM nodes. */
function richText(text, q) {
  const frag = document.createDocumentFragment();
  const parts = String(text || '').split(/(https?:\/\/[^\s<>"]+)/g);
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]; if (!p) continue;
    if (i % 2 === 1) { frag.append(el('a', { href: p, target: '_blank', rel: 'noopener noreferrer' }, p)); continue; }
    if (!q) { frag.append(p); continue; }
    const low = p.toLowerCase(); let at = 0, k;
    while ((k = low.indexOf(q, at)) >= 0) { frag.append(p.slice(at, k), el('mark', {}, p.slice(k, k + q.length))); at = k + q.length; }
    frag.append(p.slice(at));
  }
  return frag;
}

function lightbox(node) { const b = el('div', { class: 'lightbox', onclick: () => b.remove() }, node); document.body.append(b); }

const urls = new Map(); // media object -> object URL
async function urlOf(m) { if (urls.has(m)) return urls.get(m); const u = URL.createObjectURL(await m.blob()); urls.set(m, u); return u; }
function releaseUrls() { for (const u of urls.values()) URL.revokeObjectURL(u); urls.clear(); }

function mediaNode(m, t) {
  const holder = el('div');
  if (m.kind === 'image' || m.kind === 'video' || m.kind === 'audio') {
    urlOf(m).then((u) => {
      let n;
      if (m.kind === 'image') n = el('img', { src: u, alt: m.name, loading: 'lazy', onclick: () => lightbox(el('img', { src: u, alt: m.name })) });
      else if (m.kind === 'video') n = el('video', { src: u, controls: true, preload: 'metadata' });
      else n = el('audio', { src: u, controls: true, preload: 'none' });
      holder.replaceChildren(n);
    }).catch(() => holder.replaceChildren(el('span', { class: 'file' }, '📎 ' + m.name + ' — ' + t('cvMissing'))));
  } else {
    holder.append(el('button', { class: 'link file', onclick: async () => { try { const b = await m.blob(); const a = el('a', { href: URL.createObjectURL(b), download: m.name }); document.body.append(a); a.click(); a.remove(); } catch (e) { alert(t('cvMissing')); } } }, '📎 ' + m.name));
  }
  return holder;
}

/**
 * opts: { t, convs, lang, isPro: () => bool, needPro: (fn) => bool (true = shown the Pro dialog), exporters: { html, txt, csv, media } (async (conv|convs) => void),
 *         freeSaved?: n, hint?: string }
 */
export function mountChat(root, opts) {
  const { t, convs } = opts;
  if (!document.getElementById('cvCss')) document.head.append(el('style', { id: 'cvCss' }, CSS));
  const fmtTime = new Intl.DateTimeFormat(opts.lang === 'ja' ? 'ja-JP' : undefined, { hour: '2-digit', minute: '2-digit' });
  const fmtDay = new Intl.DateTimeFormat(opts.lang === 'ja' ? 'ja-JP' : undefined, { weekday: 'short', year: 'numeric', month: 'long', day: 'numeric' });
  const fmtShort = new Intl.DateTimeFormat(opts.lang === 'ja' ? 'ja-JP' : undefined, { year: 'numeric', month: 'short', day: 'numeric' });

  let conv = null, me = '', q = '', hits = [], hitAt = -1, start = 0, end = 0, tab = 'chat';
  const list = el('ul'), find = el('input', { type: 'search', placeholder: t('cvFindChat') });
  const convPane = el('div', { class: 'cv-convs' }, find, list);
  const search = el('input', { type: 'search', placeholder: t('cvSearch') });
  const hitInfo = el('span', { class: 'cv-hits' });
  const prev = el('button', { class: 'btn icon', title: t('cvPrev'), onclick: () => go(hitAt - 1) }, '↑');
  const next = el('button', { class: 'btn icon', title: t('cvNext'), onclick: () => go(hitAt + 1) }, '↓');
  const meSel = el('select', { title: t('cvMe'), onchange: () => { me = meSel.value; render(); } });
  const date = el('input', { type: 'date', title: t('cvJump'), onchange: () => jumpDate(date.value) });
  const tabChat = el('button', { class: 'tab', role: 'tab', onclick: () => setTab('chat') }, t('cvTabChat'));
  const tabMedia = el('button', { class: 'tab', role: 'tab', onclick: () => setTab('media') }, t('cvTabMedia'));
  const tabStats = el('button', { class: 'tab', role: 'tab', onclick: () => { if (opts.statsPro && opts.needPro(() => setTab('stats'))) return; setTab('stats'); } }, t('cvTabStats'));
  const expBtn = el('button', { class: 'btn', onclick: (e) => exportMenu(e.currentTarget) }, t('cvExport') + ' ▾');
  const proMark = el('span', { class: 'badge' }, FULL_BADGE);
  const tools = el('div', { class: 'cv-tools' }, search, hitInfo, prev, next, el('label', { class: 'small' }, t('cvMe') + ' ', meSel), date,
    el('span', { class: 'sep' }), el('div', { class: 'tabs', role: 'tablist', style: 'margin:0;border:0' }, tabChat, tabMedia, tabStats), expBtn, proMark);
  const results = el('ul', { class: 'cv-results', hidden: true });
  const scroll = el('div', { class: 'cv-scroll' });
  const main = el('div', { class: 'cv-main' }, tools, results, scroll);
  const app = el('div', { id: 'chatApp', class: convs.length === 1 ? 'single' : '' }, convPane, main);
  root.replaceChildren(app);

  function drawConvs() {
    const f = find.value.trim().toLowerCase();
    list.replaceChildren(...convs.filter((c) => !f || c.name.toLowerCase().includes(f)).map((c) => {
      const last = c.messages.length ? c.messages[c.messages.length - 1].ts : null;
      return el('li', { class: c === conv ? 'on' : '', onclick: () => openConv(c) }, el('b', {}, c.name || '—'), el('small', {}, `${c.messages.length.toLocaleString()} · ${last ? fmtShort.format(last) : ''}`));
    }));
  }
  find.oninput = drawConvs;

  function openConv(c) {
    releaseUrls();
    conv = c; q = ''; search.value = ''; hits = []; hitAt = -1; results.hidden = true;
    const counts = new Map(); for (const m of c.messages) if (!m.sys && m.from) counts.set(m.from, (counts.get(m.from) || 0) + 1);
    const people = [...counts.keys()];
    me = c.me && counts.has(c.me) ? c.me : people.length === 2 ? people.sort((a, b) => counts.get(a) - counts.get(b))[0] : '';
    meSel.replaceChildren(el('option', { value: '' }, '—'), ...[...counts.keys()].map((p) => el('option', { value: p }, p)));
    meSel.value = me;
    const ds = c.messages.filter((m) => m.ts); date.min = ds.length ? dayKey(ds[0].ts) : ''; date.max = ds.length ? dayKey(ds[ds.length - 1].ts) : '';
    end = c.messages.length; start = Math.max(0, end - PAGE);
    drawConvs(); setTab('chat'); hitInfo.textContent = '';
    proMark.hidden = opts.isPro();
    if (opts.onOpen) opts.onOpen(c);
    requestAnimationFrame(() => { scroll.scrollTop = scroll.scrollHeight; });
  }

  function setTab(x) { tab = x; for (const [b, k] of [[tabChat, 'chat'], [tabMedia, 'media'], [tabStats, 'stats']]) b.setAttribute('aria-selected', String(k === x)); render(); }

  function msgNode(m, i, prevM) {
    if (m.sys) return el('div', { class: 'cv-sys' }, richText(m.text, q));
    const mine = me && m.from === me;
    const showWho = !mine && (!prevM || prevM.from !== m.from || prevM.sys || dayKey(prevM.ts) !== dayKey(m.ts));
    const b = el('div', { class: 'cv-b' }, showWho ? el('div', { class: 'who' }, m.from || '') : null,
      ...(m.media || []).map((x) => mediaNode(x, t)), m.text ? el('div', { class: 'tx' }, richText(m.text, q)) : null,
      el('div', { class: 'tm' }, m.ts ? fmtTime.format(m.ts) : ''));
    return el('div', { class: 'cv-m' + (mine ? ' me' : '') + (hits[hitAt] === i ? ' hit' : ''), 'data-i': i }, b);
  }

  function renderChat() {
    const ms = conv.messages, kids = [];
    if (start > 0) kids.push(el('div', { class: 'cv-more' }, el('button', { class: 'btn', onclick: () => { const h = scroll.scrollHeight; start = Math.max(0, start - PAGE); render(); scroll.scrollTop = scroll.scrollHeight - h; } }, t('cvEarlier'))));
    let lastDay = '';
    for (let i = start; i < end; i++) {
      const m = ms[i], d = dayKey(m.ts);
      if (d && d !== lastDay) { kids.push(el('div', { class: 'cv-day' }, el('span', {}, fmtDay.format(m.ts)))); lastDay = d; }
      kids.push(msgNode(m, i, i > start ? ms[i - 1] : null));
    }
    if (end < ms.length) kids.push(el('div', { class: 'cv-more' }, el('button', { class: 'btn', onclick: () => { end = Math.min(ms.length, end + PAGE); render(); } }, t('cvLater'))));
    if (!ms.length) kids.push(el('p', { class: 'cv-sys' }, t('cvEmpty')));
    scroll.replaceChildren(...kids);
  }

  function renderMedia() {
    const all = [];
    for (const m of conv.messages) for (const x of m.media || []) all.push([x, m]);
    if (!all.length) { scroll.replaceChildren(el('p', { class: 'cv-sys' }, t('cvNoMedia'))); return; }
    let shown = 120;
    const draw = () => {
      const figs = all.slice(0, shown).map(([x, m]) => {
        const fig = el('figure', {}, el('div', { class: 'ph' }, x.kind === 'video' ? '🎬' : x.kind === 'audio' ? '🎵' : x.kind === 'image' ? '🖼️' : '📄'), el('figcaption', {}, (m.ts ? fmtShort.format(m.ts) + ' · ' : '') + x.name));
        if (x.kind === 'image') urlOf(x).then((u) => fig.firstChild.replaceWith(el('img', { src: u, alt: x.name, loading: 'lazy', onclick: () => lightbox(el('img', { src: u, alt: x.name })) }))).catch(() => {});
        else if (x.kind === 'video') urlOf(x).then((u) => fig.firstChild.replaceWith(el('video', { src: u, preload: 'metadata', onclick: () => lightbox(el('video', { src: u, controls: true, autoplay: true })) }))).catch(() => {});
        else fig.firstChild.onclick = async () => { try { const u = await urlOf(x); const a = el('a', { href: u, download: x.name }); document.body.append(a); a.click(); a.remove(); } catch (e) {} };
        return fig;
      });
      const kids = [el('p', { class: 'cv-hits' }, t('cvMediaCount', { n: all.length.toLocaleString() })), el('div', { class: 'cv-gallery' }, ...figs)];
      if (all.length > shown) kids.push(el('div', { class: 'cv-more' }, el('button', { class: 'btn', onclick: () => { shown += 120; draw(); } }, t('cvMore'))));
      scroll.replaceChildren(...kids);
    };
    draw();
  }

  function renderStats() {
    const ms = conv.messages.filter((m) => !m.sys);
    const by = new Map(); let media = 0;
    for (const m of ms) { by.set(m.from, (by.get(m.from) || 0) + 1); media += (m.media || []).length; }
    const ds = ms.filter((m) => m.ts);
    const first = ds[0]?.ts, last = ds[ds.length - 1]?.ts;
    const days = new Set(ds.map((m) => dayKey(m.ts))).size;
    const box = (v, k) => el('div', {}, el('b', {}, v), el('span', {}, k));
    const rows = [...by].sort((a, b) => b[1] - a[1]).map(([p, n]) => el('tr', {}, el('td', {}, p || '—'), el('td', { class: 'n' }, n.toLocaleString()), el('td', { class: 'n' }, Math.round((n / ms.length) * 100) + '%')));
    scroll.replaceChildren(
      el('div', { class: 'cv-stats' }, box(ms.length.toLocaleString(), t('cvStMsgs')), box(media.toLocaleString(), t('cvStMedia')), box(days.toLocaleString(), t('cvStDays')), box(first ? fmtShort.format(first) + ' – ' + fmtShort.format(last) : '—', t('cvStRange'))),
      el('div', { class: 'scroller' }, el('table', { class: 'grid' }, el('tr', { class: 'h' }, el('td', {}, t('cvStWho')), el('td', {}, t('cvStMsgs')), el('td', {}, '%')), ...rows)),
      opts.moreStats ? opts.moreStats(conv) : '');
  }

  function render() { if (!conv) return; tools.querySelectorAll('.cv-tools > input, .cv-hits, .btn.icon, label').forEach((n) => { n.hidden = tab !== 'chat'; }); if (tab === 'chat') renderChat(); else if (tab === 'media') renderMedia(); else renderStats(); }

  function showWindow(i) { if (i < start || i >= end) { start = Math.max(0, i - Math.floor(PAGE / 2)); end = Math.min(conv.messages.length, start + PAGE); } }
  function scrollTo(i) { requestAnimationFrame(() => { const n = scroll.querySelector(`[data-i="${i}"]`); if (n) n.scrollIntoView({ block: 'center' }); }); }
  function go(k) { if (!hits.length) return; hitAt = (k + hits.length) % hits.length; hitInfo.textContent = t('cvHitOf', { i: hitAt + 1, n: hits.length }); showWindow(hits[hitAt]); setTab('chat'); scrollTo(hits[hitAt]); }

  let timer = null;
  search.oninput = () => { clearTimeout(timer); timer = setTimeout(doSearch, 250); };
  search.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); go(hitAt + 1); } };
  function doSearch() {
    q = search.value.trim().toLowerCase(); hits = []; hitAt = -1;
    if (q) conv.messages.forEach((m, i) => { if ((m.text || '').toLowerCase().includes(q) || (!m.sys && (m.media || []).some((x) => x.name.toLowerCase().includes(q)))) hits.push(i); });
    hitInfo.textContent = q ? t('cvHits', { n: hits.length.toLocaleString() }) : '';
    results.hidden = !q || !hits.length;
    results.replaceChildren(...hits.slice(0, 300).map((i, k) => { const m = conv.messages[i]; return el('li', { onclick: () => go(k) }, el('small', {}, (m.ts ? stampOf(m.ts) : '') + ' ' + (m.from || '')), richText((m.text || (m.media || []).map((x) => x.name).join(', ')).slice(0, 160), q)); }));
    if (!q) { end = conv.messages.length; start = Math.max(0, end - PAGE); }
    render();
  }

  function jumpDate(v) {
    if (!v) return;
    const i = conv.messages.findIndex((m) => m.ts && dayKey(m.ts) >= v);
    if (i < 0) return;
    start = i; end = Math.min(conv.messages.length, i + PAGE); setTab('chat');
    requestAnimationFrame(() => { scroll.scrollTop = 0; });
  }

  function exportMenu(anchor) {
    const old = document.getElementById('cvMenu'); if (old) { old.remove(); return; }
    const item = (label, sub, fn) => el('button', { class: 'mi', onclick: () => { menu.remove(); if (opts.needPro(fn)) return; fn(); } }, el('span', {}, label, el('small', {}, sub)));
    const menu = el('div', { class: 'menu', id: 'cvMenu', style: 'position:fixed;z-index:60' },
      item(t('cvExpHtml'), t('cvExpHtmlSub'), () => opts.exporters.html(conv, me)),
      item(t('cvExpTxt'), t('cvExpTxtSub'), () => opts.exporters.txt(conv)),
      item(t('cvExpCsv'), t('cvExpCsvSub'), () => opts.exporters.csv(conv)),
      item(t('cvExpMedia'), t('cvExpMediaSub'), () => opts.exporters.media(conv)),
      item(t('cvPrint'), t('cvPrintSub'), () => { start = 0; end = conv.messages.length; setTab('chat'); setTimeout(() => window.print(), 300); }),
      convs.length > 1 ? item(t('cvExpAll'), t('cvExpAllSub'), () => opts.exporters.all(convs, me)) : null,
      ...(opts.extraExports || []).map((x) => item(t(x.label), t(x.sub), () => x.fn(conv, convs, me))));
    const r = anchor.getBoundingClientRect();
    menu.style.top = r.bottom + 6 + 'px'; menu.style.right = Math.max(8, innerWidth - r.right) + 'px';
    document.body.append(menu);
    setTimeout(() => document.addEventListener('click', function off(e) { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('click', off); } }), 0);
  }

  drawConvs();
  const biggest = [...convs].sort((a, b) => b.messages.length - a.messages.length)[0];
  openConv(opts.first || biggest);
  return { openConv, refreshPro: () => { proMark.hidden = opts.isPro(); } };
}

export const CHAT_TEXT = {
  en: {
    cvFindChat: 'Find a chat…', cvSearch: 'Search messages…', cvPrev: 'Previous match', cvNext: 'Next match', cvMe: 'I am', cvJump: 'Go to date',
    cvTabChat: 'Messages', cvTabMedia: 'Photos & files', cvTabStats: 'Summary', cvExport: 'Save', cvEarlier: 'Show earlier messages', cvLater: 'Show later messages',
    cvEmpty: 'No messages in this chat.', cvNoMedia: 'No photos or files in this chat (or they were not included in the export).', cvMediaCount: '{n} photos, videos and files', cvMore: 'Show more',
    cvHits: '{n} found', cvHitOf: '{i} of {n}', cvMissing: 'not included in the export',
    cvStMsgs: 'Messages', cvStMedia: 'Photos, videos, files', cvStDays: 'Days with messages', cvStRange: 'From – to', cvStWho: 'Who',
    cvExpHtml: 'Web page (.html) with photos', cvExpHtmlSub: 'Opens in any browser. Saved as a zip with the photos.', cvExpTxt: 'Plain text (.txt)', cvExpTxtSub: 'Every message with date and name',
    cvExpCsv: 'Table for Excel (.csv)', cvExpCsvSub: 'Date, time, name, message, files', cvExpMedia: 'All photos and files', cvExpMediaSub: 'In one zip, named by date', cvPrint: 'Print or save as PDF', cvPrintSub: 'The whole chat',
    cvExpAll: 'Every chat at once', cvExpAllSub: 'One web page per chat, in one zip',
  },
  ja: {
    cvFindChat: 'トークを探す…', cvSearch: 'メッセージを検索…', cvPrev: '前の結果', cvNext: '次の結果', cvMe: '自分', cvJump: '日付へ移動',
    cvTabChat: 'メッセージ', cvTabMedia: '写真・ファイル', cvTabStats: 'まとめ', cvExport: '保存', cvEarlier: '前のメッセージを表示', cvLater: 'あとのメッセージを表示',
    cvEmpty: 'このトークにはメッセージがありません。', cvNoMedia: 'このトークには写真やファイルがありません（書き出しに含まれていない場合もあります）。', cvMediaCount: '写真・動画・ファイル {n} 件', cvMore: 'もっと表示',
    cvHits: '{n} 件', cvHitOf: '{n} 件中 {i} 件目', cvMissing: '書き出しに含まれていません',
    cvStMsgs: 'メッセージ', cvStMedia: '写真・動画・ファイル', cvStDays: 'やりとりした日', cvStRange: '期間', cvStWho: '送った人',
    cvExpHtml: 'Web ページ（.html）・写真つき', cvExpHtmlSub: 'どのブラウザーでも開けます。写真と一緒に zip で保存します。', cvExpTxt: 'テキスト（.txt）', cvExpTxtSub: 'すべてのメッセージを日時・名前つきで',
    cvExpCsv: 'Excel 用の表（.csv）', cvExpCsvSub: '日付・時刻・名前・メッセージ・ファイル', cvExpMedia: '写真とファイルをまとめて', cvExpMediaSub: '日付の名前をつけて 1 つの zip に', cvPrint: '印刷・PDF で保存', cvPrintSub: 'トーク全体',
    cvExpAll: 'すべてのトークをまとめて', cvExpAllSub: 'トークごとの Web ページを 1 つの zip に',
  },
};

/** Builders for the exports, shared by the apps. */
export function chatHtml(conv, me, mediaPath, title) {
  const rows = []; let lastDay = '';
  for (const m of conv.messages) {
    const d = dayKey(m.ts);
    if (d && d !== lastDay) { rows.push(`<div class="d"><span>${d}</span></div>`); lastDay = d; }
    if (m.sys) { rows.push(`<div class="s">${esc(m.text)}</div>`); continue; }
    const med = (m.media || []).map((x) => { const p = mediaPath(x); if (!p) return `<div class="f">📎 ${esc(x.name)}</div>`; return x.kind === 'image' ? `<a href="${esc(p)}"><img src="${esc(p)}" alt="${esc(x.name)}" loading="lazy"></a>` : x.kind === 'video' ? `<video src="${esc(p)}" controls preload="metadata"></video>` : x.kind === 'audio' ? `<audio src="${esc(p)}" controls preload="none"></audio>` : `<a class="f" href="${esc(p)}">📎 ${esc(x.name)}</a>`; }).join('');
    rows.push(`<div class="m${me && m.from === me ? ' me' : ''}"><div class="b"><div class="w">${esc(m.from)}</div>${med}${m.text ? `<div class="t">${esc(m.text)}</div>` : ''}<div class="h">${m.ts ? stampOf(m.ts).slice(11) : ''}</div></div></div>`);
  }
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>
body{font-family:"Segoe UI",system-ui,sans-serif;background:#f1f3f6;margin:0;padding:16px;color:#1d2129}h1{font-size:18px;text-align:center}
.d{text-align:center;margin:14px 0 6px}.d span{background:#e3e6ea;border-radius:99px;padding:2px 10px;font-size:12px;color:#555}
.s{text-align:center;color:#666;font-size:12.5px;margin:6px 0}.m{display:flex;margin:3px 0}.m.me{justify-content:flex-end}
.b{max-width:min(640px,80%);background:#fff;border:1px solid #e3e6ea;border-radius:12px;padding:6px 10px 4px}.me .b{background:#e6edfc}
.w{font-size:12px;font-weight:600;color:#1d4ed8}.me .w{display:none}.t{white-space:pre-wrap;overflow-wrap:anywhere}.h{font-size:11px;color:#777;text-align:right}
img,video{display:block;max-width:100%;max-height:360px;border-radius:8px;margin:4px 0}audio{max-width:100%}.f{display:block;font-size:13px;margin:4px 0}
@media print{body{background:#fff}.b{border-color:#ccc}}</style></head><body><h1>${esc(title)}</h1>${rows.join('\n')}</body></html>`;
}
export function chatTxt(conv) { return conv.messages.map((m) => `${m.ts ? stampOf(m.ts) : ''} ${m.sys ? '' : (m.from || '') + ': '}${m.text || ''}${(m.media || []).length ? ' [' + m.media.map((x) => x.name).join(', ') + ']' : ''}`).join('\r\n') + '\r\n'; }
export function chatCsvRows(conv) { return [['date', 'time', 'from', 'message', 'files'], ...conv.messages.map((m) => [m.ts ? stampOf(m.ts).slice(0, 10) : '', m.ts ? stampOf(m.ts).slice(11) : '', m.sys ? '' : m.from || '', m.text || '', (m.media || []).map((x) => x.name).join(' ')])]; }
export function mediaKind(name) {
  if (/\.(jpe?g|png|gif|webp|bmp|heic|avif)$/i.test(name)) return 'image';
  if (/\.(mp4|m4v|mov|webm|3gp)$/i.test(name)) return 'video';
  if (/\.(opus|ogg|oga|mp3|m4a|aac|wav|amr)$/i.test(name)) return 'audio';
  return 'file';
}
