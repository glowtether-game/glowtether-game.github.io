// Mind maps: XMind (.xmind, new JSON and old XML), FreeMind / Freeplane (.mm), MindManager (.mmap). Drawn as a tree and converted.
import { bytesOf, textOf, expand, base, parseXml, first, all, kids, childText, escHtml, htmlText } from '../vendor/util.js';
import { asZip, overview, svgSec, treeSvg, table, col, userError } from '../vendor/kit.js';
import { docxBlob } from '../vendor/docx.js';
const jx = (t) => ({ title: t.title || '', note: t.notes?.plain?.content || '', link: t.href || '', labels: t.labels || [], marks: (t.markers || []).map((m) => m.markerId), kids: [...(t.children?.attached || []), ...(t.children?.detached || [])].map(jx) });
const xx = (t) => ({ title: childText({ kids: kids(t, 'title') }, 'title'), note: kids(t, 'notes')[0] ? childText(kids(t, 'notes')[0], 'plain') : '', link: t.attrs['xlink:href'] || '', labels: kids(kids(t, 'labels')[0], 'label').map((l) => childText({ kids: [l] }, 'label')), marks: kids(kids(t, 'marker-refs')[0], 'marker-ref').map((m) => m.attrs['marker-id']), kids: kids(kids(t, 'children')[0], 'topics').flatMap((x) => kids(x, 'topic')).map(xx) });
const fm = (n) => { const rich = kids(n, 'richcontent'); const node = rich.find((r) => r.attrs.TYPE === 'NODE'), note = rich.find((r) => r.attrs.TYPE === 'NOTE' || r.attrs.TYPE === 'DETAILS'); const tx = (r) => first(r, 'body') ? all(r, 'body').flatMap((b) => b.kids).map(function f(k) { return typeof k === 'string' ? k : k.kids.map(f).join(''); }).join(' ').replace(/\s+/g, ' ').trim() : ''; return { title: n.attrs.TEXT ?? (node ? tx(node) : ''), note: note ? tx(note) : '', link: n.attrs.LINK || '', labels: [], marks: kids(n, 'icon').map((i) => i.attrs.BUILTIN), kids: kids(n, 'node').map(fm) }; };
const mj = (t) => ({ title: kids(t, 'Text')[0]?.attrs.PlainText || '', note: first({ kids: kids(t, 'NotesGroup') }, 'NotesXhtmlData')?.attrs.PreviewPlainText || '', link: kids(t, 'Hyperlink')[0]?.attrs.Url || '', labels: [], marks: [], kids: kids(kids(t, 'SubTopics')[0], 'Topic').map(mj) });
export async function readMaps(list) {
  const out = [];
  for (const it of list) {
    const p = it.path || it.file.name, n = base(p).replace(/\.[^.]+$/, '');
    if (/\.mm$/i.test(p)) { const m = first(parseXml(await textOf(it.file)), 'map'); const r = m && kids(m, 'node')[0]; if (r) out.push({ title: n, root: fm(r) }); continue; }
    if (!/\.(xmind|mmap|zip)$/i.test(p)) continue;
    const fs = await expand(asZip([it], /\.(xmind|mmap)$/i)); const f = (re) => fs.find((x) => re.test(x.path));
    if (f(/\.mm$/i)) out.push(...await readMaps(fs.filter((x) => /\.mm$/i.test(x.path))));
    const cj = f(/\/content\.json$/), cx = f(/\/content\.xml$/), dx = f(/\/Document\.xml$/);
    if (cj) { const s = JSON.parse(await textOf(cj.file)); for (const sh of s) out.push({ title: sh.title || n, root: jx(sh.rootTopic) }); }
    else if (cx) { const doc = parseXml(await textOf(cx.file)); for (const sh of all(doc, 'sheet')) { const t = kids(sh, 'topic')[0]; if (t) out.push({ title: childText({ kids: kids(sh, 'title') }, 'title') || n, root: xx(t) }); } }
    else if (dx) { const t = first(first(parseXml(await textOf(dx.file)), 'OneTopic') || { kids: [] }, 'Topic'); if (t) out.push({ title: n, root: mj(t) }); }
    else if (f(/encryption|manifest\.json$/) && !cj && !cx) throw userError('This map could not be read (it may be protected with a password): ' + base(p));
  }
  return out;
}
export const walk = (n, fn, d = 0, trail = []) => { fn(n, d, trail); n.kids.forEach((k) => walk(k, fn, d + 1, [...trail, n.title])); };
export const toMd = (r) => { const o = []; walk(r, (n, d) => { const t = n.title.replace(/\s*\n\s*/g, ' '); o.push(d === 0 ? `# ${t}\n` : '  '.repeat(d - 1) + '- ' + (n.link && /^http/.test(n.link) ? `[${t}](${n.link})` : t)); if (n.note) o.push((d ? '  '.repeat(d) : '') + '> ' + n.note.replace(/\s*\n\s*/g, ' ')); }); return o.join('\n') + '\n'; };
export const toOpml = (m) => { const f = (n, i) => `${'  '.repeat(i)}<outline text="${escHtml(n.title)}"${n.note ? ` _note="${escHtml(n.note)}"` : ''}${n.kids.length ? `>\n${n.kids.map((k) => f(k, i + 1)).join('\n')}\n${'  '.repeat(i)}</outline>` : '/>'}`; return `<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0">\n<head><title>${escHtml(m.title)}</title></head>\n<body>\n${f(m.root, 1)}\n</body>\n</opml>\n`; };
export const toMm = (m) => { const f = (n) => `<node TEXT="${escHtml(n.title)}"${n.link ? ` LINK="${escHtml(n.link)}"` : ''}>${n.note ? `<richcontent TYPE="NOTE"><html><head/><body><p>${escHtml(n.note)}</p></body></html></richcontent>` : ''}${n.kids.map(f).join('')}</node>`; return `<map version="1.0.1">\n${f(m.root)}\n</map>\n`; };
export async function build(list, L) {
  const maps = await readMaps(list); if (!maps.length) return null; const rows = [];
  for (const m of maps) walk(m.root, (n, d, tr) => rows.push({ map: m.title, level: d, title: n.title, path: tr.join(' › '), note: n.note, labels: n.labels.join(', '), link: n.link, leaf: !n.kids.length }));
  const conv = (ext, f) => (c) => (maps.length === 1 ? c.save(`${maps[0].title}.${ext}`, f(maps[0])) : c.zipSave(`Mind maps ${ext}.zip`, maps.map((m) => [`${m.title}.${ext}`, f(m)])));
  const acts = [[L('OPML outline (.opml)', 'OPML のアウトライン（.opml）'), L('For OmniOutliner, Dynalist, Workflowy, MindNode …', 'OmniOutliner・Dynalist・Workflowy・MindNode など用'), conv('opml', toOpml), true], [L('FreeMind / Freeplane map (.mm)', 'FreeMind・Freeplane のマップ（.mm）'), '', conv('mm', toMm), true], [L('Word outline (.docx)', 'Word のアウトライン（.docx）'), '', (c) => c.save(`${maps[0].title}.docx`, docxBlob(maps.flatMap((m) => { const o = []; walk(m.root, (n, d) => { o.push({ type: d < 3 ? 'h' + (d + 1) : 'li', level: Math.max(0, d - 3), runs: [{ text: n.title }] }); if (n.note) o.push({ type: 'quote', runs: [{ text: n.note }] }); }); return o; }), maps[0].title)), true]];
  return { title: maps.map((m) => m.title).join(', '), maps, sections: [
    svgSec(L('Map', 'マップ'), maps.map((m) => ({ title: m.title, svg: treeSvg(m.root) })), L),
    { kind: 'items', title: L('Outline', 'アウトライン'), items: maps.map((m) => ({ title: m.title, md: toMd(m.root), html: `<style>ul{line-height:1.7}</style>${(function f(n, d) { return (d ? '<li>' : '<h2>') + escHtml(n.title) + (d ? '' : '</h2>') + (n.note ? `<br><small>${escHtml(n.note)}</small>` : '') + (n.kids.length ? `<ul>${n.kids.map((k) => f(k, d + 1)).join('')}</ul>` : '') + (d ? '</li>' : ''); })(m.root, 0)}` })), actions: acts },
    table(L('Topics', 'トピック'), [col('map', L('Map', 'マップ')), col('level', L('Level', '階層'), { num: true }), col('title', L('Topic', 'トピック')), col('path', L('Under', '親')), col('note', L('Note', 'メモ')), col('labels', L('Labels', 'ラベル')), col('link', L('Link', 'リンク'))], rows, { actions: acts }),
    overview(L('Overview', 'まとめ'), [[L('Maps', 'マップ'), maps.length], [L('Topics', 'トピック'), rows.length], [L('With notes', 'メモつき'), rows.filter((r) => r.note).length], [L('Deepest level', '最も深い階層'), Math.max(...rows.map((r) => r.level))]]),
  ] };
}
