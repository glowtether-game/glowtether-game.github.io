// Onepeek: turns a page as written by one2html (a DOM Document) into simple blocks, and blocks into text and Markdown.
// blocks: { type: 'title'|'h1'..'h6'|'p'|'li'|'check'|'table'|'img'|'file'|'ink', runs: [{ text, b, i, u, s, sup, sub, href }],
//           level, ordered, checked, rows: [[blocks]], src, alt, width }
const SKIP = new Set(['STYLE', 'SCRIPT', 'TITLE', 'HEAD', 'NOSCRIPT']);
const HEAD = /^H[1-6]$/;

function styleOf(e) {
  const s = (e.getAttribute && e.getAttribute('style')) || '';
  const r = {};
  if (/font-weight:\s*(bold|[6-9]00)/i.test(s) || e.tagName === 'STRONG' || e.tagName === 'B') r.b = true;
  if (/font-style:\s*italic/i.test(s) || e.tagName === 'EM' || e.tagName === 'I') r.i = true;
  if (/text-decoration:[^;]*underline/i.test(s) || e.tagName === 'U') r.u = true;
  if (/text-decoration:[^;]*line-through/i.test(s) || e.tagName === 'S' || e.tagName === 'DEL') r.s = true;
  if (/vertical-align:\s*super/i.test(s) || e.tagName === 'SUP') r.sup = true;
  if (/vertical-align:\s*sub/i.test(s) || e.tagName === 'SUB') r.sub = true;
  return r;
}
const cls = (e) => ' ' + ((e.getAttribute && e.getAttribute('class')) || '') + ' ';
const isBlockEl = (e) => e.nodeType === 1 && /^(P|H[1-6]|LI|UL|OL|TABLE|IMG|EMBED|AUDIO|VIDEO|OBJECT|DIV)$/.test(e.tagName);
/** Handwriting (ink) is drawn as SVG; OneNote's recognised words, if any, are in its <title>. */
function inkBlock(svg) { const t = [...svg.childNodes].find((k) => k.nodeType === 1 && k.tagName.toLowerCase() === 'title'); return { type: 'ink', text: t ? t.textContent.trim() : '' }; }
const hasBlockChild = (e) => [...e.childNodes].some((c) => c.nodeType === 1 && (isBlockEl(c) || (c.tagName !== 'A' && c.querySelector && c.querySelector('p,h1,h2,h3,h4,h5,h6,table,ul,ol,img,embed,audio,video,object'))));

/** Inline runs of an element; images and files inside it are put into `extra`. */
function runsOf(node, st, runs, extra) {
  for (const c of node.childNodes) {
    if (c.nodeType === 3) { const t = c.nodeValue.replace(/[ \t\r\n]+/g, ' '); if (t) runs.push({ text: t, ...st }); continue; }
    if (c.nodeType !== 1) continue;
    const tag = c.tagName;
    if (tag.toLowerCase() === 'svg') { extra.push(inkBlock(c)); continue; }
    if (SKIP.has(tag)) continue;
    if (/ note-tag-icon /.test(cls(c))) continue; // check boxes and tag icons (read by the caller)
    if (tag === 'BR') { runs.push({ text: '\n', ...st }); continue; }
    if (tag === 'IMG') { extra.push(imgBlock(c)); continue; }
    if (/^(EMBED|AUDIO|VIDEO|OBJECT)$/.test(tag)) { extra.push({ type: 'file', src: c.getAttribute('src') || c.getAttribute('data') || '' }); continue; }
    if (tag.toLowerCase() === 'math') { const t = (c.getAttribute('alttext') || c.textContent || '').replace(/\s+/g, ' ').trim(); if (t) runs.push({ text: t, ...st }); continue; }
    const s2 = { ...st, ...styleOf(c) };
    if (tag === 'A' && c.getAttribute('href')) s2.href = c.getAttribute('href');
    runsOf(c, s2, runs, extra);
  }
  return runs;
}

function tidy(runs) {
  const out = [];
  for (const r of runs) {
    const last = out[out.length - 1];
    if (last && ['b', 'i', 'u', 's', 'sup', 'sub', 'href'].every((k) => last[k] === r[k])) last.text += r.text; else out.push({ ...r });
  }
  if (out.length) { out[0].text = out[0].text.replace(/^[ \n]+/, ''); out[out.length - 1].text = out[out.length - 1].text.replace(/[ \n]+$/, ''); }
  return out.filter((r) => r.text);
}
const textOfRuns = (runs) => runs.map((r) => r.text).join('');
const blank = (runs) => !textOfRuns(runs).replace(/[\s\u00a0]+/g, '');

function imgBlock(e) {
  const w = /max-width:\s*([\d.]+)px/.exec(e.getAttribute('style') || '');
  return { type: 'img', src: e.getAttribute('src') || '', alt: e.getAttribute('alt') || '', width: w ? +w[1] : null };
}

function walk(node, ctx, out) {
  for (const c of node.childNodes) {
    if (c.nodeType === 3) { if (c.nodeValue.trim()) out.push({ type: 'p', runs: tidy([{ text: c.nodeValue }]) }); continue; }
    if (c.nodeType !== 1 || SKIP.has(c.tagName)) continue;
    const tag = c.tagName;
    if (tag.toLowerCase() === 'svg') { out.push(inkBlock(c)); continue; }
    if (tag === 'UL' || tag === 'OL') {
      if (/ tagged-list /.test(cls(c))) { walk(c, { ...ctx, tagged: true }, out); continue; }
      walk(c, { ...ctx, depth: (ctx.depth || 0) + 1, ordered: tag === 'OL', n: 0 }, out); continue;
    }
    if (tag === 'TABLE') {
      const rows = [...c.querySelectorAll('tr')].filter((tr) => tr.closest('table') === c).map((tr) => [...tr.children].filter((td) => /^T[DH]$/.test(td.tagName)).map((td) => { const b = []; walk(td, {}, b); return b; }));
      out.push({ type: 'table', rows }); continue;
    }
    if (tag === 'IMG') { out.push(imgBlock(c)); continue; }
    if (/^(EMBED|AUDIO|VIDEO|OBJECT)$/.test(tag)) { out.push({ type: 'file', src: c.getAttribute('src') || c.getAttribute('data') || '' }); continue; }
    if (tag === 'LI' || HEAD.test(tag) || tag === 'P' || (tag === 'DIV' && !hasBlockChild(c)) || (tag === 'SPAN' && !hasBlockChild(c))) {
      const extra = [];
      const own = tag === 'LI' ? { childNodes: [...c.childNodes].filter((k) => !(k.nodeType === 1 && /^(UL|OL)$/.test(k.tagName))) } : c;
      const runs = tidy(runsOf(own, styleOf(c), [], extra));
      const box = c.querySelector && c.querySelector('[role=checkbox]');
      let b;
      if (box && (!box.closest('li') || box.closest('li') === c || tag !== 'LI')) b = { type: 'check', checked: box.getAttribute('aria-checked') === 'true', runs, level: Math.max(0, (ctx.depth || 1) - 1) };
      else if (tag === 'LI' && !ctx.tagged) b = { type: 'li', ordered: !!ctx.ordered, n: ++ctx.n, level: Math.max(0, (ctx.depth || 1) - 1), runs };
      else if (HEAD.test(tag)) b = { type: 'h' + tag[1], runs };
      else b = { type: 'p', runs };
      if (ctx.title) b = { type: ctx.titleDone ? 'meta' : 'title', runs };
      if (!blank(runs) || b.type === 'check') { out.push(b); if (ctx.title) ctx.titleDone = true; }
      out.push(...extra);
      if (tag === 'LI') for (const k of c.childNodes) if (k.nodeType === 1 && /^(UL|OL)$/.test(k.tagName)) walk({ childNodes: [k] }, ctx, out);
      continue;
    }
    if (tag === 'DIV' && / title /.test(cls(c)) && !ctx.title) { walk(c, { ...ctx, title: true, titleDone: false }, out); continue; }
    walk(c, ctx, out);
  }
}

/** Blocks of one page. The title's date and time lines are left out (the page dates are kept separately). */
export function pageBlocks(doc) {
  const out = [];
  walk(doc.body || doc, {}, out);
  // one drawing is often many SVGs in a row: keep one handwriting block for them
  return out.filter((b, k) => b.type !== 'meta' && !(b.type === 'ink' && out[k - 1] && out[k - 1].type === 'ink' && (!b.text || b.text === out[k - 1].text)));
}

/** Plain text of the blocks (for search). */
export function blocksText(blocks) {
  const t = [];
  for (const b of blocks) {
    if (b.runs) t.push(textOfRuns(b.runs));
    if (b.rows) for (const r of b.rows) for (const c of r) t.push(blocksText(c));
    if (b.type === 'img' && b.alt) t.push(b.alt);
    if (b.type === 'ink' && b.text) t.push(b.text);
  }
  return t.join('\n');
}

const mdEsc = (s) => s.replace(/([\\`*_[\]<>|])/g, '\\$1');
function mdRuns(runs) {
  return runs.map((r) => {
    const lines = r.text.split('\n');
    return lines.map((line) => {
      const lead = line.match(/^\s*/)[0], trail = line.match(/\s*$/)[0];
      let s = mdEsc(line.trim().replace(/\u00a0/g, ' '));
      if (!s) return line;
      if (r.sup) s = `<sup>${s}</sup>`; if (r.sub) s = `<sub>${s}</sub>`;
      if (r.u) s = `<u>${s}</u>`;
      if (r.s) s = `~~${s}~~`;
      if (r.i) s = `*${s}*`;
      if (r.b) s = `**${s}**`;
      if (r.href) s = `[${s}](${r.href.replace(/[()\s]/g, (c) => encodeURIComponent(c))})`;
      return lead + s + trail;
    }).join('  \n');
  }).join('');
}
const lineStart = (s) => s.replace(/^(#{1,6} |[-+] |\d+[.)] )/, '\\$1');
const encPath = (p) => p.split('/').map(encodeURIComponent).join('/');

/** Markdown of one page. asset(src) -> path for a picture or file (or null to leave it out). */
export function toMarkdown(page, blocks, asset = (s) => s) {
  const fm = ['---', `title: ${JSON.stringify(page.title || '')}`];
  if (page.created) fm.push(`created: ${new Date(page.created * 1000).toISOString()}`);
  if (page.updated) fm.push(`updated: ${new Date(page.updated * 1000).toISOString()}`);
  if (page.section) fm.push(`section: ${JSON.stringify(page.section)}`);
  if (page.notebook) fm.push(`notebook: ${JSON.stringify(page.notebook)}`);
  fm.push('---', '');
  const out = [];
  const md = (b, inCell) => {
    const txt = b.runs ? mdRuns(b.runs) : '';
    switch (b.type) {
      case 'title': return `# ${txt}`;
      case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': return `${'#'.repeat(+b.type[1] + 1)} ${txt}`;
      case 'h6': return `###### ${txt}`;
      case 'li': return `${'    '.repeat(b.level || 0)}${b.ordered ? (b.n || 1) + '.' : '-'} ${txt}`;
      case 'check': return `${'    '.repeat(b.level || 0)}- [${b.checked ? 'x' : ' '}] ${txt}`;
      case 'img': { const p = asset(b.src); return p ? `![${mdEsc(b.alt || '')}](${encPath(p)})` : ''; }
      case 'file': { const p = asset(b.src); const n = decodeURIComponent(b.src.split('/').pop()); return p ? `[${mdEsc(n)}](${encPath(p)})` : mdEsc(n); }
      case 'ink': return inCell ? '' : b.text ? `*(handwriting: ${mdEsc(b.text)})*` : '*(handwriting)*';
      case 'table': {
        if (inCell) return b.rows.map((r) => r.map((c) => c.map((x) => md(x, true)).join(' ')).join(' / ')).join(' / ');
        const w = Math.max(...b.rows.map((r) => r.length), 1);
        const cell = (c) => c.map((x) => md(x, true)).filter(Boolean).join('<br>').replace(/\n/g, '<br>').replace(/\|/g, '\\|') || ' ';
        const rows = b.rows.map((r) => { const cs = r.map(cell); while (cs.length < w) cs.push(' '); return `| ${cs.join(' | ')} |`; });
        rows.splice(1, 0, `|${' --- |'.repeat(w)}`);
        return rows.join('\n');
      }
      default: return lineStart(txt);
    }
  };
  let prev = null;
  for (const b of blocks) {
    const s = md(b, false);
    if (!s) continue;
    const tight = prev && /^(li|check)$/.test(prev) && /^(li|check)$/.test(b.type);
    out.push((out.length && !tight ? '\n' : '') + s);
    prev = b.type;
  }
  return fm.join('\n') + out.join('\n') + '\n';
}
