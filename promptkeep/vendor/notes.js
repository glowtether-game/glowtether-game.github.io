// Shared notes viewer for Keepout (Google Keep) and Enexpeek (Evernote).
// A note: { id, title, html, created, updated, tags: [], pinned, archived, trashed, color, attachments: [{ name, mime, blob: () => Promise<Blob>, ref? }] }
import { el, safeName, saveTo } from './appkit.js';
import { ZipOut, pickOutputFolder } from './zipout.js';
import { docxBlob } from './docx.js';

const CSS = `
#notesApp{display:grid;grid-template-columns:minmax(260px,360px) 1fr;height:calc(100vh - 52px)}
.nt-left{display:flex;flex-direction:column;border-right:1px solid var(--line);min-height:0;background:var(--paper)}
.nt-tools{display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:10px;border-bottom:1px solid var(--line)}
.nt-tools input[type=search]{flex:1 1 160px;min-width:0;padding:7px 10px;border:1px solid var(--line);border-radius:9px;font:inherit;background:var(--bg);color:var(--ink)}
.nt-tools label{font-size:12.5px;color:var(--muted);display:flex;gap:4px;align-items:center}
.nt-count{font-size:12px;color:var(--muted);padding:6px 12px;border-bottom:1px solid var(--line);display:flex;gap:8px;align-items:center}
.nt-list{list-style:none;margin:0;padding:0;overflow:auto;flex:1}
.nt-list li{display:grid;grid-template-columns:20px 1fr;gap:2px 8px;padding:9px 12px;border-bottom:1px solid var(--line);cursor:pointer}
.nt-list li:hover,.nt-list li.on{background:var(--accent-soft)}
.nt-list li input{grid-row:span 2;margin-top:4px}
.nt-list b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nt-list small{grid-column:2;color:var(--muted);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.nt-sw{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:6px;border:1px solid var(--line-strong)}
.nt-bar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:8px 12px;border-top:1px solid var(--line)}
.nt-view{overflow:auto;padding:22px 28px;min-width:0}
.nt-view h1{font-size:22px;margin:0 0 6px}
.nt-meta{color:var(--muted);font-size:12.5px;margin-bottom:12px;display:flex;gap:8px;flex-wrap:wrap}
.nt-meta span.tag{border:1px solid var(--line);border-radius:99px;padding:0 8px}
.nt-body{line-height:1.65;overflow-wrap:anywhere;max-width:860px}
.nt-body img{max-width:100%;height:auto;border-radius:6px}
.nt-body table{border-collapse:collapse}.nt-body td,.nt-body th{border:1px solid var(--line);padding:4px 8px}
.nt-body pre{background:var(--hdr);padding:10px;border-radius:8px;overflow:auto}
.nt-atts{display:flex;gap:8px;flex-wrap:wrap;margin-top:16px}
.nt-empty{color:var(--muted);text-align:center;margin-top:30vh}
@media (max-width:820px){#notesApp{grid-template-columns:1fr;height:auto}.nt-left{max-height:50vh}}
@media print{.nt-left,.bar,.foot{display:none!important}#notesApp{display:block;height:auto}.nt-view{overflow:visible}}
`;

// ---------- sanitizing and converting ----------
const OK_TAGS = new Set('a,b,strong,i,em,u,s,strike,del,sup,sub,p,div,span,br,hr,h1,h2,h3,h4,h5,h6,ul,ol,li,blockquote,pre,code,table,thead,tbody,tr,td,th,img,font,input,label,center,small,big,mark'.split(','));
/** Returns a safe DOM fragment: only plain tags, no scripts, no event handlers, no outside pictures. */
export function sanitize(html, resolveSrc) {
  const doc = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  const walk = (node) => {
    for (const c of [...node.childNodes]) {
      if (c.nodeType === 8) { c.remove(); continue; }
      if (c.nodeType !== 1) continue;
      const tag = c.tagName.toLowerCase();
      if (['script', 'style', 'iframe', 'object', 'embed', 'link', 'meta', 'svg', 'math', 'form', 'button', 'select', 'textarea', 'video', 'audio'].includes(tag)) { c.remove(); continue; }
      if (!OK_TAGS.has(tag)) { walk(c); c.replaceWith(...c.childNodes); continue; }
      for (const a of [...c.attributes]) {
        const n = a.name.toLowerCase();
        const keep = (n === 'href' && tag === 'a' && /^(https?:|mailto:)/i.test(a.value)) || (n === 'src' && tag === 'img') || (tag === 'input' && (n === 'type' || n === 'checked')) || n === 'colspan' || n === 'rowspan' || n === 'alt';
        if (!keep) c.removeAttribute(a.name);
      }
      if (tag === 'a') { c.setAttribute('target', '_blank'); c.setAttribute('rel', 'noopener noreferrer'); }
      if (tag === 'img') { const s = c.getAttribute('src') || ''; const r = resolveSrc ? resolveSrc(s, c) : null; if (r) c.setAttribute('src', r); else if (!/^(data:|blob:)/i.test(s)) c.remove(); }
      if (tag === 'input') { if (c.getAttribute('type') !== 'checkbox') { c.remove(); continue; } c.setAttribute('disabled', ''); }
      walk(c);
    }
  };
  walk(doc.body);
  return doc.body;
}

/** HTML (already sanitized body element) -> Markdown */
export function toMarkdown(root, imgName = (src) => src) {
  const out = [];
  const inline = (n) => {
    if (n.nodeType === 3) return n.nodeValue.replace(/\s+/g, ' ').replace(/([*_`\[\]])/g, '\\$1');
    if (n.nodeType !== 1) return '';
    const t = n.tagName.toLowerCase(), inner = () => [...n.childNodes].map(inline).join('');
    if (t === 'br') return '  \n';
    if (t === 'b' || t === 'strong') { const s = inner().trim(); return s ? `**${s}**` : ''; }
    if (t === 'i' || t === 'em') { const s = inner().trim(); return s ? `*${s}*` : ''; }
    if (t === 's' || t === 'strike' || t === 'del') return `~~${inner()}~~`;
    if (t === 'code') return '`' + n.textContent + '`';
    if (t === 'a') return `[${inner() || n.getAttribute('href')}](${n.getAttribute('href') || ''})`;
    if (t === 'img') return `![${n.getAttribute('alt') || ''}](${imgName(n.getAttribute('src') || '', n)})`;
    if (t === 'input') return n.hasAttribute('checked') ? '[x] ' : '[ ] ';
    return inner();
  };
  const block = (n, depth = 0) => {
    if (n.nodeType === 3) { const s = n.nodeValue.trim(); if (s) out.push(s, ''); return; }
    if (n.nodeType !== 1) return;
    const t = n.tagName.toLowerCase();
    if (/^h[1-6]$/.test(t)) { out.push('#'.repeat(+t[1]) + ' ' + inline(n).trim(), ''); return; }
    if (t === 'ul' || t === 'ol') { let k = 1; for (const li of n.children) { if (li.tagName.toLowerCase() !== 'li') continue; const sub = [...li.children].filter((c) => /^(ul|ol)$/i.test(c.tagName)); const txt = [...li.childNodes].filter((c) => !sub.includes(c)).map(inline).join('').trim(); out.push('  '.repeat(depth) + (t === 'ol' ? `${k++}. ` : '- ') + txt); for (const s of sub) block(s, depth + 1); } if (!depth) out.push(''); return; }
    if (t === 'blockquote') { const s = inline(n).trim(); out.push(...s.split('\n').map((l) => '> ' + l), ''); return; }
    if (t === 'pre') { out.push('```', n.textContent.replace(/\n$/, ''), '```', ''); return; }
    if (t === 'hr') { out.push('---', ''); return; }
    if (t === 'table') { const rows = [...n.querySelectorAll('tr')].map((r) => [...r.children].map((c) => inline(c).trim().replace(/\|/g, '\\|'))); if (rows.length) { const w = Math.max(...rows.map((r) => r.length)); const pad = (r) => [...r, ...Array(w - r.length).fill('')]; out.push('| ' + pad(rows[0]).join(' | ') + ' |', '|' + ' --- |'.repeat(w), ...rows.slice(1).map((r) => '| ' + pad(r).join(' | ') + ' |'), ''); } return; }
    const hasBlock = [...n.children].some((c) => /^(p|div|ul|ol|h[1-6]|table|blockquote|pre|hr)$/i.test(c.tagName));
    if ((t === 'div' || t === 'body' || t === 'center' || t === 'li') && hasBlock) { for (const c of n.childNodes) block(c, depth); return; }
    const s = inline(n).trim(); if (s) out.push(s, '');
  };
  block(root);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

/** HTML (sanitized body) -> docx blocks */
export function toBlocks(root) {
  const blocks = [];
  const runsOf = (n, st = {}) => {
    if (n.nodeType === 3) { const s = n.nodeValue.replace(/\s+/g, ' '); return s ? [{ text: s, ...st }] : []; }
    if (n.nodeType !== 1) return [];
    const t = n.tagName.toLowerCase();
    if (t === 'br') return [{ text: '\n', ...st }];
    if (t === 'img') return [{ text: `[${n.getAttribute('alt') || 'image'}]`, ...st, i: true }];
    if (t === 'input') return [{ text: n.hasAttribute('checked') ? '☑ ' : '☐ ' }];
    const ns = { ...st, ...(t === 'b' || t === 'strong' ? { b: true } : {}), ...(t === 'i' || t === 'em' ? { i: true } : {}), ...(t === 'u' ? { u: true } : {}), ...(t === 'a' ? { href: n.getAttribute('href') } : {}), ...(t === 'code' ? { mono: true } : {}) };
    return [...n.childNodes].flatMap((c) => runsOf(c, ns));
  };
  const walk = (n, depth = 0) => {
    if (n.nodeType === 3) { if (n.nodeValue.trim()) blocks.push({ type: 'p', runs: [{ text: n.nodeValue.trim() }] }); return; }
    if (n.nodeType !== 1) return;
    const t = n.tagName.toLowerCase();
    if (/^h[1-6]$/.test(t)) { blocks.push({ type: +t[1] <= 1 ? 'h2' : 'h3', runs: runsOf(n) }); return; }
    if (t === 'ul' || t === 'ol') { let k = 1; for (const li of n.children) { const sub = [...li.children].filter((c) => /^(ul|ol)$/i.test(c.tagName)); blocks.push({ type: 'li', ordered: t === 'ol', n: k++, level: depth, runs: [...li.childNodes].filter((c) => !sub.includes(c)).flatMap((c) => runsOf(c)) }); for (const s of sub) walk(s, depth + 1); } return; }
    if (t === 'blockquote') { blocks.push({ type: 'quote', runs: runsOf(n) }); return; }
    if (t === 'pre') { for (const line of n.textContent.split('\n')) blocks.push({ type: 'code', runs: [{ text: line }] }); return; }
    if (t === 'table') { for (const r of n.querySelectorAll('tr')) blocks.push({ type: 'p', runs: [...r.children].flatMap((c, k) => [...(k ? [{ text: ' | ' }] : []), ...runsOf(c)]) }); return; }
    const hasBlock = [...n.children].some((c) => /^(p|div|ul|ol|h[1-6]|table|blockquote|pre)$/i.test(c.tagName));
    if (hasBlock) { for (const c of n.childNodes) walk(c, depth); return; }
    const runs = runsOf(n); if (runs.some((r) => r.text.trim())) blocks.push({ type: 'p', runs });
  };
  walk(root);
  return blocks;
}

const urls = new Map();
async function urlOf(a) { if (urls.has(a)) return urls.get(a); const u = URL.createObjectURL(await a.blob()); urls.set(a, u); return u; }

/**
 * opts: { t, lang, isPro, needPro(fn) -> bool, freeExport, appName, colors?: {name: css}, imgFor(note, src) -> attachment|null, folderOf?(note) -> folder name in saved zips }
 */
export function mountNotes(root, notes, opts) {
  const { t } = opts;
  if (!document.getElementById('ntCss')) document.head.append(el('style', { id: 'ntCss' }, CSS));
  const fmt = new Intl.DateTimeFormat(opts.lang === 'ja' ? 'ja-JP' : undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  const fmtL = new Intl.DateTimeFormat(opts.lang === 'ja' ? 'ja-JP' : undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const tags = [...new Set(notes.flatMap((n) => n.tags))].sort();
  const q = el('input', { type: 'search', placeholder: t('ntSearch') });
  const tagSel = el('select', {}, el('option', { value: '' }, t('ntAllTags')), ...tags.map((x) => el('option', { value: x }, x)));
  tagSel.hidden = !tags.length;
  const arch = el('input', { type: 'checkbox' }), trash = el('input', { type: 'checkbox' });
  const hasArch = notes.some((n) => n.archived), hasTrash = notes.some((n) => n.trashed);
  const count = el('span'), selAll = el('input', { type: 'checkbox', title: t('ntSelAll') });
  const list = el('ul', { class: 'nt-list' }), view = el('div', { class: 'nt-view' }, el('p', { class: 'nt-empty' }, t('ntPick')));
  const sel = new Set(); let shown = [], cur = null, limit = 300;
  const proMark = el('span', { class: 'badge' }, t('fullBadge'));
  const bar = el('div', { class: 'nt-bar' }, el('span', { class: 'small', style: 'color:var(--muted)' }, t('ntSave')),
    el('button', { class: 'btn', onclick: () => exp('md') }, 'Markdown'), el('button', { class: 'btn', onclick: () => exp('docx') }, 'Word'), el('button', { class: 'btn', onclick: () => exp('html') }, 'HTML'), opts.print ? el('button', { class: 'btn', title: t('ntPrintSub'), onclick: () => { if (!cur) { alert(t('ntNone')); return; } window.print(); } }, t('ntPrint')) : null,
    ...(opts.extra || []).map((x) => el('button', { class: 'btn', id: x.id || null, title: x.title || '', onclick: () => x.run({ isPro: opts.isPro, needPro: opts.needPro, toast: (m) => { const d = el('div', { class: 'toast', role: 'status' }, m); document.body.append(d); setTimeout(() => d.remove(), 5000); } }) }, x.label)), proMark);
  const freeNote = el('div', { class: 'small', style: 'padding:0 12px 8px;color:var(--muted)' });
  root.replaceChildren(el('div', { id: 'notesApp' },
    el('div', { class: 'nt-left' }, el('div', { class: 'nt-tools' }, q, tagSel, hasArch ? el('label', {}, arch, t('ntArchived')) : null, hasTrash ? el('label', {}, trash, t('ntTrash')) : null),
      el('div', { class: 'nt-count' }, el('label', {}, selAll), count), list, bar, freeNote), view));

  const snippet = (n) => (n.text || '').replace(/\s+/g, ' ').slice(0, 90);
  function filter() {
    const s = q.value.trim().toLowerCase(), tg = tagSel.value;
    shown = notes.filter((n) => (!n.archived || arch.checked) && (!n.trashed || trash.checked) && (!tg || n.tags.includes(tg)) && (!s || (n.title + ' ' + (n.text || '') + ' ' + n.tags.join(' ')).toLowerCase().includes(s)));
    shown.sort((a, b) => (b.pinned - a.pinned) || ((b.updated || b.created || 0) - (a.updated || a.created || 0)));
    limit = 300; drawList();
  }
  function drawList() {
    count.textContent = t('ntCount', { n: shown.length.toLocaleString(), t: notes.length.toLocaleString(), s: sel.size });
    const rows = shown.slice(0, limit).map((n) => {
      const cb = el('input', { type: 'checkbox', onclick: (e) => { e.stopPropagation(); e.target.checked ? sel.add(n) : sel.delete(n); drawCount(); } }); cb.checked = sel.has(n);
      return el('li', { class: n === cur ? 'on' : '', onclick: () => open(n) }, cb,
        el('b', {}, n.color && opts.colors?.[n.color] ? el('span', { class: 'nt-sw', style: `background:${opts.colors[n.color]}` }) : null, (n.pinned ? '📌 ' : '') + (n.title || snippet(n) || t('ntUntitled'))),
        el('small', {}, `${n.updated || n.created ? fmt.format(n.updated || n.created) : ''}${n.tags.length ? ' · ' + n.tags.join(', ') : ''}${n.attachments.length ? ' · 📎' + n.attachments.length : ''}`));
    });
    if (shown.length > limit) rows.push(el('li', { onclick: () => { limit += 300; drawList(); } }, el('span'), el('b', {}, t('ntMore'))));
    list.replaceChildren(...rows);
    drawCount();
  }
  function drawCount() { count.textContent = t('ntCount', { n: shown.length.toLocaleString(), t: notes.length.toLocaleString(), s: sel.size }); proMark.hidden = opts.isPro(); freeNote.textContent = opts.isPro() ? '' : t('ntFree', { n: opts.freeExport }); }
  selAll.onchange = () => { for (const n of shown) selAll.checked ? sel.add(n) : sel.delete(n); drawList(); };
  q.oninput = filter; tagSel.onchange = filter; arch.onchange = filter; trash.onchange = filter;

  async function open(n) {
    cur = n; drawList();
    const body = sanitize(n.html, (src, img) => { const a = opts.imgFor && opts.imgFor(n, src, img); if (a) { urlOf(a).then((u) => { img.src = u; }).catch(() => img.remove()); return 'data:,'; } return null; });
    const nb = el('div', { class: 'nt-body' }); nb.append(...body.childNodes);
    const shownAtt = n.attachments.filter((a) => !a.inline);
    view.replaceChildren(el('h1', {}, n.title || t('ntUntitled')),
      el('div', { class: 'nt-meta' }, n.created ? el('span', {}, t('ntCreated') + ' ' + fmtL.format(n.created)) : null, n.updated ? el('span', {}, t('ntUpdated') + ' ' + fmtL.format(n.updated)) : null, ...n.tags.map((x) => el('span', { class: 'tag' }, x)), n.archived ? el('span', { class: 'tag' }, t('ntArchived')) : null, n.trashed ? el('span', { class: 'tag' }, t('ntTrash')) : null),
      nb,
      shownAtt.length ? el('div', { class: 'nt-atts' }, ...shownAtt.map((a) => el('button', { class: 'btn', onclick: async () => { const b = await a.blob(); await saveTo(null, safeName(a.name), b, new Set()); } }, '📎 ' + a.name))) : '');
    view.scrollTop = 0;
  }

  async function exp(kind) {
    let pick = sel.size ? [...sel] : cur ? [cur] : [];
    if (!pick.length) { alert(t('ntNone')); return; }
    if (!opts.isPro() && pick.length > opts.freeExport) { if (opts.needPro(() => exp(kind))) return; }
    const toast = (m) => { const d = el('div', { class: 'toast', role: 'status' }, m); document.body.append(d); setTimeout(() => d.remove(), 5000); };
    try {
      if (kind === 'docx') {
        const blocks = [];
        pick.forEach((n, k) => {
          if (k) blocks.push({ type: 'break' });
          blocks.push({ type: 'h1', runs: [{ text: n.title || t('ntUntitled') }] });
          blocks.push({ type: 'meta', runs: [{ text: [n.created ? fmtL.format(n.created) : '', n.tags.join(', ')].filter(Boolean).join(' · ') }] });
          blocks.push(...toBlocks(sanitize(n.html)));
        });
        const name = await saveTo(null, safeName(pick.length === 1 ? pick[0].title || opts.appName : `${opts.appName} ${pick.length}`) + '.docx', docxBlob(blocks, opts.appName), new Set());
        toast(t('ntSaved', { f: name })); opts.onSaved && opts.onSaved(); return;
      }
      let dir = null; try { dir = await pickOutputFolder(); } catch (e) { return; }
      const out = new ZipOut(safeName(`${opts.appName} ${kind === 'md' ? 'Markdown' : 'HTML'} ${new Date().toISOString().slice(0, 10)}`), dir);
      const used = new Set();
      const uniq = (p) => { let x = p, k = 2; while (used.has(x.toLowerCase())) x = p.replace(/(\.[^./]+)?$/, ` (${k++})$1`); used.add(x.toLowerCase()); return x; };
      for (const n of pick) {
        const base = uniq((opts.folderOf ? safeName(opts.folderOf(n)) + '/' : '') + safeName(n.title || n.text?.slice(0, 40) || t('ntUntitled')));
        const attPath = new Map();
        for (const a of n.attachments) { try { const pre = opts.folderOf ? safeName(opts.folderOf(n)) + '/' : ''; const p = uniq(`${pre}attachments/${safeName(a.name)}`); await out.add(p, new Uint8Array(await (await a.blob()).arrayBuffer()), n.updated || n.created || undefined); attPath.set(a, p.slice(pre.length)); } catch (e) {} }
        const body = sanitize(n.html, (src, img) => { const a = opts.imgFor && opts.imgFor(n, src, img); return a && attPath.has(a) ? attPath.get(a) : null; });
        const date = n.updated || n.created || new Date();
        if (kind === 'md') {
          const front = `---\ntitle: "${(n.title || '').replace(/"/g, '\\"')}"\n${n.created ? `created: ${n.created.toISOString()}\n` : ''}${n.updated ? `updated: ${n.updated.toISOString()}\n` : ''}${n.tags.length ? `tags: [${n.tags.map((x) => JSON.stringify(x)).join(', ')}]\n` : ''}---\n\n`;
          const links = n.attachments.filter((a) => attPath.has(a) && !a.inline).map((a) => `- [${a.name}](${encodeURI(attPath.get(a))})`).join('\n');
          await out.add(base + '.md', new TextEncoder().encode(front + (n.title ? `# ${n.title}\n\n` : '') + toMarkdown(body, (s) => encodeURI(s)) + (links ? '\n' + links + '\n' : '')), date);
        } else {
          const div = document.createElement('div'); div.append(...body.childNodes);
          const html = `<!doctype html><meta charset="utf-8"><title>${(n.title || '').replace(/</g, '&lt;')}</title><style>body{font-family:Segoe UI,system-ui,sans-serif;max-width:820px;margin:24px auto;padding:0 16px;line-height:1.6}img{max-width:100%}</style><h1>${(n.title || '').replace(/</g, '&lt;')}</h1>${div.innerHTML}`;
          await out.add(base + '.html', new TextEncoder().encode(html), date);
        }
      }
      const files = await out.close(); toast(t('ntSaved', { f: files.join(', ') })); opts.onSaved && opts.onSaved();
    } catch (e) { toast(t('ntErr', { m: e.message || String(e) })); }
  }

  filter();
  if (shown[0]) open(shown[0]);
  return { refresh: drawCount };
}

export const NOTES_TEXT = {
  en: { ntSearch: 'Search notes…', ntAllTags: 'All labels', ntArchived: 'Archived', ntTrash: 'Trash', ntPick: 'Choose a note on the left.', ntCount: '{n} of {t} · {s} selected', ntSelAll: 'Select all shown', ntUntitled: '(untitled)', ntMore: 'Show more', ntSave: 'Save selected as', ntCreated: 'Created', ntUpdated: 'Edited', ntNone: 'Select notes first (tick the boxes), or open a note.', ntSaved: 'Saved {f}.', ntErr: 'Something went wrong: {m}', ntFree: 'Free version: save up to {n} notes at a time.', ntPrint: 'PDF', ntPrintSub: 'Print the open item or save it as PDF' },
  ja: { ntSearch: 'メモを検索…', ntAllTags: 'すべてのラベル', ntArchived: 'アーカイブ', ntTrash: 'ゴミ箱', ntPick: '左の一覧からメモを選んでください。', ntCount: '{t} 件中 {n} 件 · {s} 件選択', ntSelAll: '表示中をすべて選ぶ', ntUntitled: '（無題）', ntMore: 'もっと表示', ntSave: '選んだメモを保存', ntCreated: '作成', ntUpdated: '更新', ntNone: '先にメモを選ぶ（チェックを入れる）か、メモを開いてください。', ntSaved: '{f} を保存しました。', ntErr: '問題が起きました：{m}', ntFree: '無料版では、一度に {n} 件まで保存できます。', ntPrint: 'PDF', ntPrintSub: '開いているものを印刷・PDF で保存' },
};
