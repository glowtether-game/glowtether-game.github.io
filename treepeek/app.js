import { startApp, VIEW_CSS } from './vendor/shell.js';
import { el, saveTo, csvBlob } from './vendor/appkit.js';
import { decode, readGedcom, fatherMother, spousesOf, ahnen, descendants, years, stats, check, csvRows } from './src/gedcom.js';

const VERSION = '1.0.0';
const T = {
  en: {
    drop: 'Drop a GEDCOM family tree file (.ged) here', sub: 'See every person, family and source of your tree, with charts. Everything stays on this PC.',
    chooseFile: 'Choose the .ged file', hint: 'Export it from your family tree site or program: Ancestry (Trees › Tree settings › Export tree), MyHeritage (Manage trees › Export to GEDCOM), FamilySearch, RootsMagic, Gramps, Family Tree Maker…',
    tag: 'Reads GEDCOM 5.5, 5.5.1 and 7.0 in any encoding (UTF-8, ANSEL, ANSI). Photos are not part of a GEDCOM file.',
    none: 'No people were found. Choose a GEDCOM file (.ged).', title: '{n} people · {f} families',
    find: 'Find a person…', person: 'Person', pedigree: 'Ancestors', fan: 'Fan chart', desc: 'Descendants', statsT: 'Statistics', checkT: 'Check',
    born: 'Born', died: 'Died', parents: 'Parents', spouse: 'Spouse', children: 'Children', siblings: 'Brothers and sisters', notes: 'Notes', sources: 'Sources', occupation: 'Occupation', married: 'Married',
    unknown: 'Unknown', save: 'Save', saveCsv: 'Everyone as a table (CSV for Excel)', print: 'Print this chart or save it as PDF', saved: 'Saved {f}.',
    sPeople: 'People', sFam: 'Families', sSrc: 'Sources', sMen: 'Men', sWomen: 'Women', sRange: 'Births from – to', sAge: 'Average age at death', sSur: 'Most common surnames', sPlace: 'Most common places',
    cNone: 'No problems found.', cCount: '{n} things worth a look', gens: 'Generations',
    proTitle: 'Treepeek full version', proBody: 'Print the ancestor, fan and descendant charts or save them as PDF, save everyone as a table for Excel, and see the statistics and the error check (impossible dates, duplicates, missing people).',
  },
  ja: {
    drop: 'GEDCOM の家系図ファイル（.ged）をここにドラッグ', sub: '家系図のすべての人・家族・出典を、図と一緒に見られます。すべてこの PC の中で動きます。',
    chooseFile: '.ged ファイルを選ぶ', hint: '家系図のサイトやソフトから書き出してください：Ancestry（ツリーの設定 › ツリーのエクスポート）、MyHeritage（ツリーの管理 › GEDCOM にエクスポート）、FamilySearch、RootsMagic、Gramps など。',
    tag: 'GEDCOM 5.5・5.5.1・7.0 に、どの文字コード（UTF-8・ANSEL・ANSI）でも対応。写真は GEDCOM ファイルに入っていません。',
    none: '人が見つかりませんでした。GEDCOM ファイル（.ged）を選んでください。', title: '{n} 人 · {f} 家族',
    find: '人を探す…', person: '人', pedigree: '祖先', fan: '扇形の図', desc: '子孫', statsT: '統計', checkT: 'チェック',
    born: '生まれ', died: '没', parents: '両親', spouse: '配偶者', children: '子ども', siblings: 'きょうだい', notes: 'メモ', sources: '出典', occupation: '職業', married: '結婚',
    unknown: '不明', save: '保存', saveCsv: '全員を表で（Excel 用 CSV）', print: 'この図を印刷・PDF で保存', saved: '{f} を保存しました。',
    sPeople: '人数', sFam: '家族', sSrc: '出典', sMen: '男性', sWomen: '女性', sRange: '生まれた年の範囲', sAge: '亡くなった平均の年齢', sSur: '多い名字', sPlace: '多い場所',
    cNone: '問題は見つかりませんでした。', cCount: '確認したほうがよいこと {n} 件', gens: '世代',
    proTitle: 'Treepeek 完全版', proBody: '祖先・扇形・子孫の図の印刷と PDF での保存、全員を Excel 用の表で保存、統計とチェック（ありえない日付・重複・見つからない人）が使えます。',
  },
};

const CSS = `
#tp{display:grid;grid-template-columns:minmax(230px,300px) 1fr;height:calc(100vh - 52px)}
.tp-left{display:flex;flex-direction:column;border-right:1px solid var(--line);background:var(--paper);min-height:0}
.tp-left input{margin:10px;padding:7px 10px;border:1px solid var(--line);border-radius:9px;font:inherit;background:var(--bg);color:var(--ink)}
.tp-left ul{list-style:none;margin:0;padding:0;overflow:auto;flex:1}
.tp-left li{padding:7px 12px;border-bottom:1px solid var(--line);cursor:pointer;display:flex;flex-direction:column}
.tp-left li:hover,.tp-left li.on{background:var(--accent-soft)}
.tp-left li small{color:var(--muted);font-size:12px}
.tp-main{display:flex;flex-direction:column;min-width:0;min-height:0}
.tp-tools{display:flex;gap:6px;flex-wrap:wrap;align-items:center;padding:8px 12px;border-bottom:1px solid var(--line);background:var(--paper)}
.tp-tools .sep{flex:1}
.tp-body{flex:1;overflow:auto;padding:18px 22px}
.tp-body h1{font-size:22px;margin:0 0 4px}
.tp-facts{display:grid;grid-template-columns:max-content 1fr;gap:4px 14px;margin:10px 0 16px}
.tp-facts dt{color:var(--muted)}.tp-facts dd{margin:0}
.tp-link{color:var(--accent);cursor:pointer;text-decoration:underline;text-underline-offset:2px}
.tp-body section{margin:14px 0}.tp-body h3{font-size:14px;color:var(--muted);margin:0 0 4px;font-weight:650}
.tp-note{white-space:pre-wrap;background:var(--paper);border:1px solid var(--line);border-radius:8px;padding:8px 12px}
svg.tp-chart{display:block;max-width:100%;height:auto;color:var(--ink)}
svg.tp-chart .bx{fill:var(--paper);stroke:var(--line-strong);cursor:pointer}svg.tp-chart .bx.m{stroke:#3b82f6}svg.tp-chart .bx.f{stroke:#ec4899}
svg.tp-chart text{fill:currentColor;font-family:inherit}svg.tp-chart .ln{stroke:var(--line-strong);fill:none}
.tp-desc{font-size:14px}.tp-desc div{padding:2px 0;border-left:2px solid var(--line);padding-left:8px}
@media (max-width:820px){#tp{grid-template-columns:1fr;height:auto}.tp-left{max-height:40vh}}
@media print{.bar,.foot,.tp-left,.tp-tools{display:none!important}#tp{display:block;height:auto}.tp-body{overflow:visible;padding:0}svg.tp-chart{width:100%}}
`;

async function parse(list) {
  const f = list.find((x) => /\.ged$/i.test(x.path)) || list[0];
  const t = readGedcom(decode(new Uint8Array(await f.file.arrayBuffer())));
  t.fileName = f.file.name;
  return t.people.size ? t : null;
}

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, a = {}, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(a)) if (v !== null && v !== undefined) e.setAttribute(k, v); for (const k of kids) if (k != null) e.append(k); return e; };
const short = (n, max) => (n.length > max ? n.slice(0, max - 1) + '…' : n);

function mount(root, tree, ctx) {
  const { t } = ctx;
  if (!document.getElementById('vwCss')) document.head.append(el('style', { id: 'vwCss' }, VIEW_CSS));
  if (!document.getElementById('tpCss')) document.head.append(el('style', { id: 'tpCss' }, CSS));
  const P = tree.people;
  const all = [...P.values()].sort((a, b) => (a.surname || '').localeCompare(b.surname || '') || (a.given || '').localeCompare(b.given || ''));
  let cur = null, tab = 'person';
  const find = el('input', { type: 'search', placeholder: t('find') }); const list = el('ul');
  const body = el('div', { class: 'tp-body' });
  const tabs = ['person', 'pedigree', 'fan', 'desc', 'statsT', 'checkT'].map((k) => el('button', { class: 'tab', role: 'tab', 'data-tab': k, onclick: () => setTab(k) }, t(k), (k === 'statsT' || k === 'checkT') ? badgeSlot() : null));
  function badgeSlot() { const sp = el('span', { class: 'bslot' }); return sp; }
  const saveBtn = el('button', { class: 'btn', onclick: (e) => menu(e.currentTarget) }, t('save') + ' ▾');
  root.replaceChildren(el('div', { id: 'tp' }, el('div', { class: 'tp-left' }, find, list), el('div', { class: 'tp-main' }, el('div', { class: 'tp-tools' }, el('div', { class: 'tabs', role: 'tablist', style: 'margin:0;border:0' }, ...tabs), el('span', { class: 'sep' }), saveBtn), body)));
  const nm = (id) => (P.get(id)?.name || t('unknown'));
  const link = (id) => (id && P.has(id) ? el('span', { class: 'tp-link', onclick: () => go(id) }, P.get(id).name || t('unknown'), ' ', el('small', { class: 'muted' }, years(P.get(id)))) : el('span', { class: 'muted' }, t('unknown')));

  function drawList() {
    const q = find.value.trim().toLowerCase();
    const rows = all.filter((p) => !q || (p.name + ' ' + (p.birth?.place || '') + ' ' + years(p)).toLowerCase().includes(q)).slice(0, 2000);
    list.replaceChildren(...rows.map((p) => el('li', { class: p.id === cur ? 'on' : '', onclick: () => go(p.id) }, el('b', {}, p.name || t('unknown')), el('small', {}, [years(p), p.birth?.place].filter(Boolean).join(' · ')))));
  }
  find.oninput = drawList;
  function go(id) { cur = id; drawList(); render(); }
  function setTab(k) {
    if ((k === 'statsT' || k === 'checkT') && ctx.needFull(() => setTab(k))) return;
    tab = k; for (const b of tabs) b.setAttribute('aria-selected', String(b.dataset.tab === k)); render();
  }

  function personView() {
    const p = P.get(cur); const [f, m] = fatherMother(tree, cur);
    const ev = (e) => (e ? [e.date?.text, e.place].filter(Boolean).join(', ') : '');
    const sib = new Set(); for (const fid of p.famc) for (const c of tree.families.get(fid)?.children || []) if (c !== cur) sib.add(c);
    const facts = el('dl', { class: 'tp-facts' }, el('dt', {}, t('born')), el('dd', {}, ev(p.birth) || '—'), p.death ? el('dt', {}, t('died')) : null, p.death ? el('dd', {}, ev(p.death) || '—') : null,
      p.occupation ? el('dt', {}, t('occupation')) : null, p.occupation ? el('dd', {}, p.occupation) : null);
    return [el('h1', {}, p.name || t('unknown'), ' ', el('small', { class: 'muted' }, p.sex === 'M' ? '♂' : p.sex === 'F' ? '♀' : '')), facts,
      el('section', {}, el('h3', {}, t('parents')), el('div', {}, link(f)), el('div', {}, link(m))),
      ...spousesOf(tree, cur).map((sp) => el('section', {}, el('h3', {}, t('spouse')), el('div', {}, link(sp.spouse), sp.family.marr ? el('small', { class: 'muted' }, ' · ' + t('married') + ' ' + [sp.family.marr.date?.text, sp.family.marr.place].filter(Boolean).join(', ')) : null),
        sp.children.length ? el('h3', { style: 'margin-top:8px' }, t('children')) : null, ...sp.children.map((c) => el('div', {}, link(c))))),
      sib.size ? el('section', {}, el('h3', {}, t('siblings')), ...[...sib].map((c) => el('div', {}, link(c)))) : null,
      p.notes.length ? el('section', {}, el('h3', {}, t('notes')), ...p.notes.map((n) => el('div', { class: 'tp-note' }, n))) : null,
      p.sources.length ? el('section', {}, el('h3', {}, t('sources')), ...p.sources.map((x) => { const so = tree.sources.get(x); return el('div', {}, so.title, so.author ? el('small', { class: 'muted' }, ' · ' + so.author) : null); })) : null].filter(Boolean);
  }

  function box(id, x, y, w, h) {
    const p = P.get(id);
    const g = s('g', { transform: `translate(${x},${y})` });
    g.append(s('rect', { class: 'bx ' + (p?.sex === 'M' ? 'm' : p?.sex === 'F' ? 'f' : ''), width: w, height: h, rx: 6 }));
    g.append(s('text', { x: 8, y: 18, 'font-size': 13, 'font-weight': 600 }, short(p ? p.name || t('unknown') : '—', Math.floor(w / 7.4))));
    if (p) g.append(s('text', { x: 8, y: 35, 'font-size': 11, opacity: 0.7 }, short([years(p), p.birth?.place].filter(Boolean).join(' · '), Math.floor(w / 6))));
    if (p) { g.style.cursor = 'pointer'; g.addEventListener('click', () => go(id)); }
    return g;
  }
  function pedigree() {
    const G = 4, W = 210, H = 44, gap = 34, rows = 2 ** (G - 1), RH = 54;
    const a = ahnen(tree, cur, G);
    const svg = s('svg', { class: 'tp-chart', viewBox: `0 0 ${G * (W + gap)} ${rows * RH + 10}`, width: G * (W + gap) });
    const pos = (i) => { const g = Math.floor(Math.log2(i)); const k = i - 2 ** g; const slot = (rows * RH) / 2 ** g; return [g * (W + gap), k * slot + slot / 2 - H / 2 + 5]; };
    for (let i = 2; i < 2 ** G; i++) { if (!a[i]) continue; const [x, y] = pos(i), [px, py] = pos(i >> 1); svg.append(s('path', { class: 'ln', d: `M${px + W},${py + H / 2} H${px + W + gap / 2} V${y + H / 2} H${x}` })); }
    for (let i = 1; i < 2 ** G; i++) if (a[i] || i < 4) { const [x, y] = pos(i); svg.append(box(a[i], x, y, W, H)); }
    return [el('h1', {}, t('pedigree') + ': ' + nm(cur)), svg];
  }
  function fan() {
    const G = 5, R0 = 70, RW = 78, cx = R0 + RW * (G - 1) + 10, cy = cx;
    const a = ahnen(tree, cur, G);
    const svg = s('svg', { class: 'tp-chart', viewBox: `0 0 ${cx * 2} ${cy + 30}`, width: cx * 2 });
    const pt = (r, ang) => [cx + r * Math.cos(ang), cy - r * Math.sin(ang)];
    svg.append(s('path', { class: 'bx', d: `M${cx - R0},${cy} A${R0},${R0} 0 0 1 ${cx + R0},${cy} Z` }));
    svg.append(s('text', { x: cx, y: cy - 30, 'text-anchor': 'middle', 'font-size': 13, 'font-weight': 600 }, short(nm(cur), 18)));
    svg.append(s('text', { x: cx, y: cy - 12, 'text-anchor': 'middle', 'font-size': 11, opacity: 0.7 }, years(P.get(cur))));
    for (let g = 1; g < G; g++) {
      const n = 2 ** g, r1 = R0 + RW * (g - 1), r2 = r1 + RW;
      for (let k = 0; k < n; k++) {
        const id = a[2 ** g + k];
        const a1 = Math.PI - (k * Math.PI) / n, a2 = Math.PI - ((k + 1) * Math.PI) / n;
        const [x1, y1] = pt(r1, a1), [x2, y2] = pt(r2, a1), [x3, y3] = pt(r2, a2), [x4, y4] = pt(r1, a2);
        const p = P.get(id);
        const seg = s('path', { class: 'bx ' + (p?.sex === 'M' ? 'm' : p?.sex === 'F' ? 'f' : ''), d: `M${x1},${y1} L${x2},${y2} A${r2},${r2} 0 0 1 ${x3},${y3} L${x4},${y4} A${r1},${r1} 0 0 0 ${x1},${y1} Z` });
        if (p) { seg.addEventListener('click', () => go(id)); seg.append(s('title', {}, `${p.name} ${years(p)}`)); }
        svg.append(seg);
        if (!p) continue;
        const mid = (a1 + a2) / 2, rm = (r1 + r2) / 2; const [tx, ty] = pt(rm, mid);
        const md = (mid * 180) / Math.PI; const rot = md > 90 ? 180 - md : -md;
        const tx1 = s('text', { x: tx, y: ty, 'text-anchor': 'middle', 'dominant-baseline': 'middle', 'font-size': g >= 3 ? 10 : 11, transform: g >= 3 ? `rotate(${rot},${tx},${ty})` : null, style: 'pointer-events:none' }, short(p.given || p.name, g >= 3 ? 12 : 16));
        svg.append(tx1);
        if (g <= 2) svg.append(s('text', { x: tx, y: ty + 14, 'text-anchor': 'middle', 'font-size': 10, opacity: 0.7, style: 'pointer-events:none' }, short(p.surname || '', 14)));
      }
    }
    return [el('h1', {}, t('fan') + ': ' + nm(cur)), svg];
  }
  function descView() {
    const d = descendants(tree, cur, 6);
    return [el('h1', {}, t('desc') + ': ' + nm(cur)), el('div', { class: 'tp-desc' }, ...d.map((x) => el('div', { style: `margin-left:${x.depth * 26}px${x.spouseOf ? ';border-left-style:dashed' : ''}` }, x.spouseOf ? '⚭ ' : '', link(x.id))))];
  }
  function statsView() {
    const st = stats(tree);
    const tile = (v, k) => el('div', {}, el('b', {}, v == null ? '—' : String(v)), el('span', {}, k));
    const table = (rows) => el('table', { class: 'grid' }, ...rows.map(([k, v]) => el('tr', {}, el('td', {}, k), el('td', { class: 'n' }, v.toLocaleString()))));
    return [el('h1', {}, t('statsT')), el('div', { class: 'tiles' }, tile(st.people, t('sPeople')), tile(st.families, t('sFam')), tile(st.sources, t('sSrc')), tile(st.men, t('sMen')), tile(st.women, t('sWomen')), tile(st.earliest ? `${st.earliest}–${st.latest}` : null, t('sRange')), tile(st.avgAge, t('sAge'))),
      el('h2', {}, t('sSur')), table(st.surnames), el('h2', {}, t('sPlace')), table(st.places)];
  }
  function checkView() {
    const c = check(tree);
    return [el('h1', {}, t('checkT')), el('p', { class: 'muted' }, c.length ? t('cCount', { n: c.length }) : t('cNone')),
      el('table', { class: 'grid', id: 'checkTable' }, ...c.map((x) => el('tr', {}, el('td', {}, P.has(x.id) ? link(x.id) : x.id), el('td', {}, x.text))))];
  }
  function render() {
    if (!cur) return;
    const v = { person: personView, pedigree, fan, desc: descView, statsT: statsView, checkT: checkView }[tab]();
    body.replaceChildren(...v); body.scrollTop = 0;
  }
  function menu(anchor) {
    const old = document.getElementById('tpMenu'); if (old) { old.remove(); return; }
    const item = (label, fn) => el('button', { class: 'mi', onclick: () => { m.remove(); if (ctx.needFull(fn)) return; fn(); } }, label);
    const m = el('div', { class: 'menu', id: 'tpMenu', style: 'position:fixed;z-index:60' },
      item(t('saveCsv'), async () => { const n = await saveTo(null, (tree.fileName || 'family tree').replace(/\.ged$/i, '') + '.csv', csvBlob(csvRows(tree)), new Set()); ctx.toast(t('saved', { f: n })); ctx.saved(); }),
      item(t('print'), () => { if (tab === 'person' || tab === 'statsT' || tab === 'checkT') setTab('pedigree'); setTimeout(() => window.print(), 300); }));
    const r = anchor.getBoundingClientRect(); m.style.top = r.bottom + 6 + 'px'; m.style.right = Math.max(8, innerWidth - r.right) + 'px';
    document.body.append(m);
    setTimeout(() => document.addEventListener('click', function off(e) { if (!m.contains(e.target)) { m.remove(); document.removeEventListener('click', off); } }), 0);
  }
  function refresh() { for (const b of root.querySelectorAll('.bslot')) b.replaceChildren(ctx.badge() ? ' ' : '', ctx.badge() || ''); }
  // start with the person with the most ancestors in the file (usually the tree owner or a grandchild)
  let best = all[0].id, bn = -1;
  for (const p of all) { const n = ahnen(tree, p.id, 4).filter(Boolean).length; if (n > bn) { bn = n; best = p.id; } }
  refresh(); setTab('person'); go(best);
  return { refresh, go };
}

startApp({ key: 'treepeek', name: 'Treepeek', sku: 'treepeek_full', storeId: '', version: VERSION, live: false, T, parse, mount,
  title: (d, t) => t('title', { n: d.people.size.toLocaleString(), f: d.families.size.toLocaleString() }) });
