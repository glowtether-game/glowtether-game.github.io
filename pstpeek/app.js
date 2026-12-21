import { Unzip, UnzipInflate } from './vendor/fflate.js';
import { startApp, VIEW_CSS } from './vendor/shell.js';
import { ZipOut, pickOutputFolder } from './vendor/zipout.js';
import { el, saveTo, safeName, csvBlob } from './vendor/appkit.js';
import { readOlmXml } from './src/olm.js';
import { toEml, toMbox, contactRows, toIcs, htmlText } from './src/mailmodel.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop an Outlook .pst, .ost or .olm file here', sub: 'Read your Outlook mail without Outlook: folders, mails and attachments. Even very large files. Everything stays on this PC.',
    chooseFile: 'Choose the file', hint: 'Outlook for Windows keeps them in Documents\\Outlook Files (.pst) or %LOCALAPPDATA%\\Microsoft\\Outlook (.ost). Outlook for Mac: File › Export makes an .olm archive.',
    tag: 'Opens Unicode and older ANSI .pst files, .ost files (also Outlook 2013 and later) and Mac .olm archives. Password-protected (encrypted) .pst files can’t be opened.',
    none: 'Nothing was found in this file.', title: '{n} folders', bad: 'This file could not be opened: {m}', encrypted: 'This .pst is protected with strong encryption and can’t be opened without Outlook.',
    search: 'Search this folder…', searchAll: 'Search every folder', from: 'From', to: 'To', cc: 'Cc', date: 'Date', noSubject: '(no subject)', pick: 'Choose a mail.', empty: 'This folder is empty.',
    att: 'Attachments', loading: 'Loading…', more: 'Show more ({n})', results: '{n} found in every folder', remote: 'Pictures from the internet are not loaded (privacy).',
    save: 'Save', sEml: 'This mail as .eml', sPdf: 'Print this mail or save it as PDF', sFolderEml: 'Every mail of this folder as .eml (zip)', sFolderMbox: 'This folder as one .mbox file',
    sAtts: 'Every attachment of this folder (zip)', sContacts: 'Contacts of this folder as a table (CSV)', sIcs: 'Calendar of this folder (.ics)', saved: 'Saved {f}.', working: 'Saving… {i} of {n}',
    start: 'Starts', end: 'Ends', where: 'Place', email: 'Email', phone: 'Phone', company: 'Company',
    proTitle: 'Pstpeek full version', proBody: 'Save mails as .eml or PDF, whole folders as .mbox or .eml, every attachment of a folder at once, contacts as a table for Excel and calendars as .ics.',
  },
  ja: {
    drop: 'Outlook の .pst・.ost・.olm ファイルをここにドラッグ', sub: 'Outlook がなくても、フォルダー・メール・添付ファイルを読めます。とても大きなファイルでも大丈夫です。すべてこの PC の中で動きます。',
    chooseFile: 'ファイルを選ぶ', hint: 'Windows の Outlook では ドキュメント\\Outlook ファイル（.pst）や %LOCALAPPDATA%\\Microsoft\\Outlook（.ost）にあります。Mac の Outlook：ファイル › エクスポート で .olm ができます。',
    tag: 'Unicode と古い ANSI の .pst、.ost（Outlook 2013 以降も）、Mac の .olm に対応。強い暗号化をかけた .pst は開けません。',
    none: 'このファイルには何も見つかりませんでした。', title: '{n} フォルダー', bad: 'このファイルを開けませんでした：{m}', encrypted: 'この .pst は強い暗号化で守られているため、Outlook なしでは開けません。',
    search: 'このフォルダーを検索…', searchAll: 'すべてのフォルダーを検索', from: '差出人', to: '宛先', cc: 'CC', date: '日時', noSubject: '（件名なし）', pick: 'メールを選んでください。', empty: 'このフォルダーは空です。',
    att: '添付ファイル', loading: '読み込み中…', more: 'もっと表示（{n}）', results: 'すべてのフォルダーで {n} 件', remote: 'インターネット上の画像は読み込みません（プライバシーのため）。',
    save: '保存', sEml: 'このメールを .eml で', sPdf: 'このメールを印刷・PDF で保存', sFolderEml: 'このフォルダーのメールを .eml で（zip）', sFolderMbox: 'このフォルダーを 1 つの .mbox で',
    sAtts: 'このフォルダーの添付ファイルをまとめて（zip）', sContacts: 'このフォルダーの連絡先を表で（CSV）', sIcs: 'このフォルダーの予定表（.ics）', saved: '{f} を保存しました。', working: '保存中… {n} 件中 {i} 件',
    start: '開始', end: '終了', where: '場所', email: 'メール', phone: '電話', company: '会社',
    proTitle: 'Pstpeek 完全版', proBody: 'メールを .eml や PDF で保存、フォルダーをまるごと .mbox や .eml で保存、フォルダーの添付ファイルをまとめて保存、連絡先を Excel 用の表に、予定表を .ics に。',
  },
};

// ---------- sources: PST/OST (in a worker) and OLM (in memory) ----------
function pstSource(file) {
  const w = new Worker('vendor/pst.js'); let n = 0; const wait = new Map();
  w.onmessage = (e) => { const { id, ok, r, err } = e.data; const p = wait.get(id); wait.delete(id); ok ? p.res(r) : p.rej(new Error(err)); };
  const ask = (cmd, args) => new Promise((res, rej) => { const id = ++n; wait.set(id, { res, rej }); w.postMessage({ id, cmd, args }); });
  const revive = (x) => (x ? { ...x, date: x.date ? new Date(x.date) : null } : x);
  return {
    async open() { const r = await ask('open', { file }); return r; },
    async list(folder) { return (await ask('list', { folder })).map(revive); },
    async get(id) { const m = revive(await ask('get', { id })); if (!m) return null; if (m.event) { m.event.start = m.event.start && new Date(m.event.start); m.event.end = m.event.end && new Date(m.event.end); } m.attachments = m.attachments.map((a) => ({ ...a, get: async () => (await ask('att', { id, i: a.i })) || new Uint8Array(0) })); return m; },
    close() { w.terminate(); },
  };
}

async function olmSource(file, busy, t) {
  const xml = [], bin = new Map(); let n = 0;
  const uz = new Unzip(); uz.register(UnzipInflate); const done = [];
  uz.onfile = (f) => { const parts = []; f.ondata = (e, d, fin) => { if (e) throw e; parts.push(d); if (fin) done.push([f.name, new Blob(parts)]); }; f.start(); };
  const r = file.stream().getReader();
  for (;;) { const { value, done: end } = await r.read(); uz.push(value || new Uint8Array(0), !!end); while (done.length) { const [nm, b] = done.shift(); if (/\.xml$/i.test(nm) && /com\.microsoft\.__(Messages|Contacts|Calendar)/.test(nm)) xml.push([nm, b]); else bin.set(nm, b); if (++n % 300 === 0) busy(t('reading', { n })); } if (end) break; }
  const getFile = async (u) => { const b = bin.get(u) || bin.get(decodeURIComponent(u)); if (!b) throw new Error('missing'); return new Uint8Array(await b.arrayBuffer()); };
  const items = [];
  for (const [nm, b] of xml) items.push(...readOlmXml(await b.text(), nm, getFile));
  const byFolder = new Map(); items.forEach((m, i) => { m.id = 'o' + i; if (!byFolder.has(m.folder)) byFolder.set(m.folder, []); byFolder.get(m.folder).push(m); });
  // tree from "account › Inbox › Work"
  const root = { id: '', name: '', path: '', count: 0, children: [] }; const nodes = new Map([['', root]]);
  for (const f of [...byFolder.keys()].sort()) {
    const parts = f.split(' › '); let path = '';
    for (const p of parts) { const parent = nodes.get(path); path = path ? path + ' › ' + p : p; if (!nodes.has(path)) { const nd = { id: path, name: p, path, count: 0, children: [] }; nodes.set(path, nd); parent.children.push(nd); } }
    nodes.get(f).count = byFolder.get(f).length;
  }
  const byId = new Map(items.map((m) => [m.id, m]));
  return { open: async () => ({ store: file.name, root }), list: async (f) => (byFolder.get(f) || []).map((m) => ({ id: m.id, kind: m.kind, cls: m.cls, subject: m.subject, from: m.from, fromAddr: m.fromAddr, to: m.to, date: m.date || m.event?.start || null, att: !!(m.attachments && m.attachments.length) })), get: async (id) => byId.get(id) || null, close() {} };
}

async function parse(list, busy, t) {
  const f = list.find((x) => /\.(pst|ost|olm)$/i.test(x.path)) || list[0];
  const src = /\.olm$/i.test(f.path) ? await olmSource(f.file, busy, t) : pstSource(f.file);
  let info;
  try { info = await src.open(); } catch (e) { src.close(); const err = new Error(e.message); err.userMessage = /encrypted/i.test(e.message) ? t('encrypted') : t('bad', { m: e.message.replace(/^PSTFile::open /, '') }); throw err; }
  const folders = []; const walk = (n, d) => { if (n.name) folders.push({ ...n, depth: d }); for (const c of n.children) walk(c, n.name ? d + 1 : d); }; walk(info.root, 0);
  if (!folders.length) { src.close(); return null; }
  return { src, folders, name: f.file.name };
}

const CSS = `#pp{display:grid;grid-template-columns:minmax(200px,260px) minmax(280px,420px) 1fr;height:calc(100vh - 52px)}
.pp-f{overflow:auto;border-right:1px solid var(--line);background:var(--paper);padding:6px 0}
.pp-f div{padding:5px 10px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14px}.pp-f div:hover,.pp-f div.on{background:var(--accent-soft)}.pp-f small{color:var(--muted);margin-left:6px}
.pp-l{display:flex;flex-direction:column;border-right:1px solid var(--line);min-height:0}.pp-l .tools{display:flex;gap:6px;padding:8px;border-bottom:1px solid var(--line);flex-wrap:wrap}
.pp-l input{flex:1 1 140px;min-width:0;padding:6px 9px;border:1px solid var(--line);border-radius:8px;font:inherit;background:var(--bg);color:var(--ink)}
.pp-l ul{list-style:none;margin:0;padding:0;overflow:auto;flex:1}.pp-l li{padding:8px 12px;border-bottom:1px solid var(--line);cursor:pointer;display:grid;grid-template-columns:1fr auto;gap:0 8px}
.pp-l li:hover,.pp-l li.on{background:var(--accent-soft)}.pp-l li b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.pp-l li span{grid-column:1/3;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13.5px}
.pp-l li small{color:var(--muted);font-size:12px;white-space:nowrap}
.pp-r{display:flex;flex-direction:column;min-width:0;min-height:0}.pp-r .head{padding:12px 18px;border-bottom:1px solid var(--line);background:var(--paper)}
.pp-r h1{font-size:19px;margin:0 0 6px}.pp-r .meta{font-size:13px;color:var(--muted);display:grid;grid-template-columns:max-content 1fr;gap:1px 10px}
.pp-r .atts{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.pp-r .body{flex:1;min-height:0;overflow:auto}
.pp-r iframe{width:100%;height:100%;border:0;background:#fff}.pp-r pre{white-space:pre-wrap;overflow-wrap:anywhere;font:inherit;padding:16px 18px;margin:0}
@media (max-width:980px){#pp{grid-template-columns:1fr;height:auto}.pp-f{max-height:30vh}.pp-l ul{max-height:40vh}.pp-r .body{min-height:50vh}}
@media print{.bar,.pp-f,.pp-l,.foot{display:none!important}#pp{display:block;height:auto}.pp-r .body{overflow:visible}}`;

function mount(root, data, ctx) {
  const { t, lang } = ctx; const { src, folders } = data;
  for (const [id, c] of [['vwCss', VIEW_CSS], ['ppCss', CSS]]) if (!document.getElementById(id)) document.head.append(el('style', { id }, c));
  const fmt = new Intl.DateTimeFormat(lang === 'ja' ? 'ja-JP' : undefined, { dateStyle: 'medium', timeStyle: 'short' });
  const fl = el('div', { class: 'pp-f' }), q = el('input', { type: 'search', placeholder: t('search') }), ul = el('ul'), right = el('div', { class: 'pp-r' }, el('p', { class: 'muted', style: 'padding:18px' }, t('pick')));
  const allBtn = el('button', { class: 'btn', onclick: () => searchAll() }, t('searchAll'));
  const saveBtn = el('button', { class: 'btn', id: 'saveBtn', onclick: (e) => menu(e.currentTarget) }, t('save') + ' ▾');
  const badge = el('span');
  root.replaceChildren(el('div', { id: 'pp' }, fl, el('div', { class: 'pp-l' }, el('div', { class: 'tools' }, q, allBtn, saveBtn, badge), ul), right));
  let folder = null, items = [], cur = null, curMail = null, limit = 300, mode = 'folder';
  fl.replaceChildren(...folders.map((f) => el('div', { style: `padding-left:${10 + f.depth * 14}px`, 'data-id': f.id, onclick: () => openFolder(f) }, f.name, f.count ? el('small', {}, String(f.count)) : '')));
  async function openFolder(f) {
    folder = f; mode = 'folder'; q.value = ''; for (const d of fl.children) d.classList.toggle('on', d.dataset.id === f.id);
    ul.replaceChildren(el('li', {}, el('span', {}, t('loading'))));
    items = (await src.list(f.id)).sort((a, b) => (b.date || 0) - (a.date || 0)); limit = 300; drawList();
  }
  function rows() { const s = q.value.trim().toLowerCase(); return mode === 'all' || !s ? items : items.filter((m) => (m.subject + ' ' + m.from + ' ' + m.fromAddr + ' ' + m.to).toLowerCase().includes(s)); }
  function drawList() {
    const rs = rows();
    if (!rs.length) { ul.replaceChildren(el('li', {}, el('span', { class: 'muted' }, t('empty')))); return; }
    ul.replaceChildren(...(mode === 'all' ? [el('li', {}, el('span', { class: 'muted' }, t('results', { n: rs.length })))] : []), ...rs.slice(0, limit).map((m) => el('li', { class: m.id === cur ? 'on' : '', onclick: () => openItem(m.id) },
      el('b', {}, m.kind === 'mail' ? m.from || m.fromAddr || '—' : m.subject || '—'), el('small', {}, m.date ? fmt.format(m.date) : ''), el('span', {}, (m.att ? '📎 ' : '') + (m.kind === 'mail' ? m.subject || t('noSubject') : m.kind === 'event' ? '📅 ' : m.kind === 'contact' ? '👤 ' : m.cls)))));
    if (rs.length > limit) ul.append(el('li', { onclick: () => { limit += 500; drawList(); } }, el('span', {}, t('more', { n: rs.length - limit }))));
  }
  q.oninput = () => { if (mode === 'all') mode = 'folder'; limit = 300; drawList(); };
  async function searchAll() {
    const s = q.value.trim().toLowerCase(); if (!s) return;
    mode = 'all'; ul.replaceChildren(el('li', {}, el('span', {}, t('loading')))); const hits = [];
    for (const f of folders) { if (!f.count) continue; for (const m of await src.list(f.id)) if ((m.subject + ' ' + m.from + ' ' + m.fromAddr + ' ' + m.to).toLowerCase().includes(s)) hits.push(m); }
    items = hits.sort((a, b) => (b.date || 0) - (a.date || 0)); limit = 300; drawList();
  }
  async function openItem(id) {
    cur = id; drawList();
    const m = await src.get(id); curMail = m; if (!m) return;
    const meta = el('div', { class: 'meta' });
    const row = (k, v) => { if (v) meta.append(el('span', {}, k), el('span', {}, v)); };
    let body;
    if (m.kind === 'contact' && m.contact) { const c = m.contact; row(t('email'), [c.email, c.email2].filter(Boolean).join(', ')); row(t('phone'), [c.mobile, c.business, c.home].filter(Boolean).join(', ')); row(t('company'), [c.company, c.title].filter(Boolean).join(', ')); body = el('pre', {}, c.note || ''); }
    else if (m.kind === 'event' && m.event) { row(t('start'), m.event.start ? fmt.format(m.event.start) : ''); row(t('end'), m.event.end ? fmt.format(m.event.end) : ''); row(t('where'), m.event.location); body = el('pre', {}, m.text || ''); }
    else {
      row(t('from'), m.fromAddr && m.from !== m.fromAddr ? `${m.from} <${m.fromAddr}>` : m.from || m.fromAddr); row(t('to'), m.to); row(t('cc'), m.cc); row(t('date'), m.date ? fmt.format(m.date) : '');
      if (m.html) {
        const remote = /<img[^>]+src=["']?https?:/i.test(m.html);
        const safeHtml = m.html.replace(/(<img\b[^>]*?)\ssrc\s*=\s*(["']?)(?:https?:|\/\/)[^"'\s>]*\2/gi, '$1 data-blocked="1"').replace(/url\(\s*['"]?(?:https?:|\/\/)[^)]*\)/gi, 'none');
        const doc = `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:"><base target="_blank"><style>body{font-family:Segoe UI,system-ui,sans-serif;margin:16px;color:#111;overflow-wrap:anywhere}img{max-width:100%}</style>${safeHtml}`;
        body = el('div', { style: 'display:flex;flex-direction:column;height:100%' }, remote ? el('p', { class: 'note', style: 'margin:8px' }, t('remote')) : '', el('iframe', { sandbox: '', srcdoc: doc, title: m.subject || '', style: 'flex:1' }));
      } else body = el('pre', {}, m.text || '');
    }
    const atts = (m.attachments || []).map((a) => el('button', { class: 'btn', title: a.size ? Math.round(a.size / 1024) + ' KB' : '', onclick: async () => { const u = await a.get(); await saveTo(null, safeName(a.name), new Blob([u], { type: a.mime || 'application/octet-stream' }), new Set()); } }, '📎 ' + a.name));
    right.replaceChildren(el('div', { class: 'head' }, el('h1', {}, m.subject || t('noSubject')), meta, atts.length ? el('div', { class: 'atts' }, ...atts) : ''), el('div', { class: 'body' }, body));
  }
  // ---------- saving (full version) ----------
  const stamp = () => new Date().toISOString().slice(0, 10);
  const nameOf = (m) => safeName(`${m.date ? m.date.toISOString().slice(0, 10) : ''} ${m.subject || 'mail'}`).slice(0, 100);
  async function folderMails(kind) { const out = []; const list = mode === 'all' ? items : await src.list(folder.id); let i = 0; for (const s of list) { if (kind && s.kind !== kind) continue; if (++i % 20 === 0) ctx.busy(t('working', { i, n: list.length }), i / list.length); const m = await src.get(s.id); if (m) out.push(m); } ctx.back(); return out; }
  const actions = {
    eml: async () => { if (!curMail) return; const n = await saveTo(null, nameOf(curMail) + '.eml', new Blob([await toEml(curMail)], { type: 'message/rfc822' }), new Set()); ctx.toast(t('saved', { f: n })); ctx.saved(); },
    pdf: () => { if (!curMail) return; const f = right.querySelector('iframe'); if (f && f.contentWindow) { try { f.contentWindow.print(); return; } catch (e) {} } window.print(); },
    folderEml: async () => { if (!folder) return; let dir = null; try { dir = await pickOutputFolder(); } catch (e) { return; } const ms = await folderMails('mail'); const out = new ZipOut(safeName(`${folder.name} ${stamp()}`), dir); const used = new Set();
      for (const m of ms) { let n = nameOf(m) + '.eml', k = 2; while (used.has(n.toLowerCase())) n = nameOf(m) + ` (${k++}).eml`; used.add(n.toLowerCase()); await out.add(n, await toEml(m), m.date || undefined); }
      const files = await out.close(); ctx.toast(t('saved', { f: files.join(', ') })); ctx.saved(); },
    mbox: async () => { if (!folder) return; const ms = await folderMails('mail'); const parts = []; for (const m of ms) parts.push({ mail: m, eml: await toEml(m) }); const n = await saveTo(null, safeName(folder.name) + '.mbox', new Blob([toMbox(parts)], { type: 'application/mbox' }), new Set()); ctx.toast(t('saved', { f: n })); ctx.saved(); },
    atts: async () => { if (!folder) return; let dir = null; try { dir = await pickOutputFolder(); } catch (e) { return; } const ms = await folderMails(null); const out = new ZipOut(safeName(`${folder.name} attachments ${stamp()}`), dir); const used = new Set();
      for (const m of ms) for (const a of m.attachments || []) { let u; try { u = await a.get(); } catch (e) { continue; } let n = safeName(a.name), k = 2; while (used.has(n.toLowerCase())) n = safeName(a.name).replace(/(\.[^.]+)?$/, ` (${k++})$1`); used.add(n.toLowerCase()); await out.add(n, u, m.date || undefined); }
      const files = await out.close(); ctx.toast(t('saved', { f: files.join(', ') })); ctx.saved(); },
    contacts: async () => { if (!folder) return; const ms = (await folderMails('contact')).map((m) => m.contact).filter(Boolean); const n = await saveTo(null, safeName(folder.name) + ' contacts.csv', csvBlob(contactRows(ms)), new Set()); ctx.toast(t('saved', { f: n })); ctx.saved(); },
    ics: async () => { if (!folder) return; const ms = (await folderMails('event')).map((m) => ({ subject: m.subject, text: m.text || htmlText(m.html), ...m.event })); const n = await saveTo(null, safeName(folder.name) + '.ics', new Blob([toIcs(ms)], { type: 'text/calendar' }), new Set()); ctx.toast(t('saved', { f: n })); ctx.saved(); },
  };
  function menu(anchor) {
    const old = document.getElementById('ppMenu'); if (old) { old.remove(); return; }
    const item = (label, key) => el('button', { class: 'mi', 'data-k': key, onclick: () => { m.remove(); const fn = () => actions[key]().catch((e) => { ctx.back(); ctx.toast(t('bad', { m: e.message })); }); if (ctx.needFull(fn)) return; fn(); } }, label);
    const m = el('div', { class: 'menu', id: 'ppMenu', style: 'position:fixed;z-index:60' }, item(t('sEml'), 'eml'), item(t('sPdf'), 'pdf'), item(t('sFolderEml'), 'folderEml'), item(t('sFolderMbox'), 'mbox'), item(t('sAtts'), 'atts'), item(t('sContacts'), 'contacts'), item(t('sIcs'), 'ics'));
    const r = anchor.getBoundingClientRect(); m.style.top = r.bottom + 6 + 'px'; m.style.left = r.left + 'px';
    document.body.append(m);
    setTimeout(() => document.addEventListener('click', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('click', off); } }), 0);
  }
  function refresh() { badge.replaceChildren(ctx.badge() || ''); }
  refresh();
  const first = folders.find((f) => /^(inbox|受信トレイ|posteingang|boîte de réception)$/i.test(f.name) && f.count) || folders.find((f) => f.count) || folders[0];
  openFolder(first);
  return { refresh, close: () => src.close() };
}

startApp({ key: 'pstpeek', name: 'Pstpeek', sku: 'pstpeek_full', storeId: '', version: VERSION, live: false, T, parse, mount,
  title: (d, t) => d.name + ' · ' + t('title', { n: d.folders.length }) });
