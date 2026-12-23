// Hangul Word Processor documents: .hwp (version 5, OLE compound file) and .hwpx (zip + XML). Text, tables and pictures.
import { bytesOf, textOf, expand, base, parseXml, kids, all, local, text as nt, inflate, escHtml, td } from '../vendor/util.js';
import { cfb, overview, asFile, table, autoTable, userError } from '../vendor/kit.js';
import { docxBlob } from '../vendor/docx.js';
const EXT8 = new Set([1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23]);
export function paraText(b) { let s = ''; for (let i = 0; i + 1 < b.length; i += 2) { const c = b[i] | (b[i + 1] << 8); if (c >= 32) s += String.fromCharCode(c); else if (EXT8.has(c)) { if (c === 9) s += '\t'; i += 14; } else if (c === 10) s += '\n'; else if (c === 24) s += '-'; else if (c === 30 || c === 31) s += ' '; } return s; }
export function records(b) { const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), out = []; let p = 0; while (p + 4 <= b.length) { const h = dv.getUint32(p, true); p += 4; let n = h >>> 20; if (n === 0xfff) { n = dv.getUint32(p, true); p += 4; } out.push({ tag: h & 0x3ff, lv: (h >>> 10) & 0x3ff, d: b.subarray(p, p + n) }); p += n; } return out; }
/** Records of one section -> blocks: { t: 'p', text } or { t: 'table', rows: [[text]] } */
export function sectionBlocks(rs) {
  const u16 = (d, o) => d[o] | (d[o + 1] << 8);
  function run(i, end) {
    const out = [];
    while (i < end) {
      const r = rs[i];
      if (r.tag === 66) { // paragraph header: its children follow with a higher level
        let j = i + 1; while (j < end && rs[j].lv > r.lv) j++; let text = ''; const after = [];
        for (let k = i + 1; k < j;) { const c = rs[k]; if (c.tag === 67) { text += paraText(c.d); k++; } else if (c.tag === 71) { let m = k + 1; while (m < j && rs[m].lv > c.lv) m++; const id = td(c.d.subarray(0, 4), 'latin1').split('').reverse().join(''); if (id === 'tbl ') after.push(tbl(k + 1, m)); else if (id !== 'head' && id !== 'foot' && id !== 'secd') after.push(...run(k + 1, m)); k = m; } else k++; }
        if (text.trim() || !after.length) out.push({ t: 'p', text }); out.push(...after); i = j;
      } else i++;
    }
    return out;
  }
  function tbl(i, end) {
    const cells = []; const lv = rs[i]?.lv; let cap = [];
    for (let k = i; k < end; k++) { const r = rs[k]; if (r.tag !== 72 || r.lv !== lv) continue; let m = k + 1; while (m < end && !(rs[m].tag === 72 && rs[m].lv === lv)) m++; const seenTable = rs.slice(i, k).some((x) => x.tag === 77 && x.lv === lv); const inner = run(k + 1, m).map((b) => (b.t === 'p' ? b.text : b.rows.map((x) => x.join(' | ')).join('\n'))).join('\n').trim(); if (!seenTable) cap.push(inner); else if (r.d.length >= 16) cells.push({ c: u16(r.d, 8), r: u16(r.d, 10), text: inner }); }
    const rows = []; for (const c of cells) { (rows[c.r] ||= [])[c.c] = c.text; } const w = Math.max(0, ...rows.map((r) => (r ? r.length : 0)));
    return { t: 'table', caption: cap.join(' '), rows: Array.from(rows, (r) => Array.from({ length: w }, (_, x) => (r && r[x]) || '')) };
  }
  return run(0, rs.length);
}
export function readHwp(b) {
  const f = cfb(b); if (!f) { if (/^HWP Document File V3/.test(td(b.subarray(0, 30), 'latin1'))) throw userError('This is an HWP 3 file (before 2002). Save it again in a newer Hangul first; only HWP 5 and HWPX can be opened.'); return null; }
  const h = f.FileHeader; if (!h || !/^HWP Document File/.test(td(h.subarray(0, 32), 'latin1'))) return null; const flags = h[36] | (h[37] << 8); const ver = [h[35], h[34], h[33], h[32]].join('.');
  if (flags & 2) throw userError('This HWP document is protected with a password and cannot be opened.');
  const un = (x) => { try { return flags & 1 ? inflate(x) : x; } catch (e) { return x; } }; let blocks = [];
  if (flags & 4) blocks = [{ t: 'p', text: td(f.PrvText || new Uint8Array(0), 'utf-16le') }]; // distribution document: only the preview text is readable
  else for (const k of Object.keys(f).filter((k) => /^BodyText\/Section\d+$/.test(k)).sort((a, c) => a.match(/\d+/)[0] - c.match(/\d+/)[0])) blocks.push(...sectionBlocks(records(un(f[k]))));
  const pics = Object.keys(f).filter((k) => /^BinData\//.test(k)).map((k) => { let d = f[k]; try { d = inflate(d); } catch (e) { /* stored without compression */ } return asFile(k.slice(8), d); });
  return { blocks, pics, ver: 'HWP ' + ver, limited: !!(flags & 4) };
}
export async function readHwpx(list) {
  const fs = await expand(list); const secs = fs.filter((x) => /Contents\/section\d+\.xml$/i.test(x.path)).sort((a, b) => a.path.match(/(\d+)\.xml/)[1] - b.path.match(/(\d+)\.xml/)[1]); if (!secs.length) return null; const blocks = [];
  const para = (p) => { let t = ''; const after = []; for (const r of kids(p, 'run')) for (const k of kids(r)) { const n = local(k.name); if (n === 't') t += k.kids.map((x) => (typeof x === 'string' ? x : local(x.name) === 'lineBreak' ? '\n' : local(x.name) === 'tab' ? '\t' : nt(x))).join(''); else if (n === 'tbl') after.push({ t: 'table', caption: '', rows: kids(k, 'tr').map((tr) => kids(tr, 'tc').map((tc) => all(tc, 'p').map((q) => all(q, 't').map(nt).join('')).join('\n').trim())) }); else after.push(...all(k, 'subList').flatMap((s) => kids(s, 'p').flatMap(para))); } return [...(t.trim() || !after.length ? [{ t: 'p', text: t }] : []), ...after]; };
  for (const s of secs) { const doc = parseXml(await textOf(s.file)); const sec = kids(doc)[0]; blocks.push(...kids(sec, 'p').flatMap(para)); }
  const pics = []; for (const x of fs) if (/\/BinData\/[^/]+$/i.test(x.path)) pics.push(asFile(base(x.path), await bytesOf(x.file))); return { blocks, pics, ver: 'HWPX', limited: false };
}
export async function build(list, L) {
  const docs = [];
  for (const it of await expand(list, (p) => /\.(hwp|hwpx)$/i.test(p))) { const n = base(it.path), b = await bytesOf(it.file); const d = b[0] === 0x50 ? await readHwpx([{ path: n + '.zip', file: it.file }]) : readHwp(b); if (d) docs.push({ ...d, name: n }); }
  if (!docs.length) return null;
  const html = (d) => (d.limited ? `<p><i>${L('This is a distribution document. Only its preview text can be read.', '配布用の文書のため、プレビューの文字だけ読めます。')}</i></p>` : '') + d.blocks.map((b) => (b.t === 'p' ? `<p>${escHtml(b.text).replace(/\n/g, '<br>') || '&nbsp;'}</p>` : `${b.caption ? `<p><b>${escHtml(b.caption)}</b></p>` : ''}<table>${b.rows.map((r) => `<tr>${r.map((c) => `<td>${escHtml(c).replace(/\n/g, '<br>')}</td>`).join('')}</tr>`).join('')}</table>`)).join('');
  const txt = (d) => d.blocks.map((b) => (b.t === 'p' ? b.text : b.rows.map((r) => r.map((c) => c.replace(/\n/g, ' ')).join('\t')).join('\n'))).join('\n');
  const blocks = (d) => d.blocks.flatMap((b) => (b.t === 'p' ? [{ type: 'p', runs: [{ text: b.text }] }] : b.rows.map((r) => ({ type: 'p', runs: [{ text: r.map((c) => c.replace(/\n/g, ' ')).join('  |  ') }] }))));
  const tabs = docs.flatMap((d) => d.blocks.filter((b) => b.t === 'table' && b.rows.length > 1).map((b, i) => autoTable(`${docs.length > 1 ? d.name + ' ' : ''}${L('Table', '表')} ${i + 1}`, b.rows[0], b.rows.slice(1))));
  return { title: docs.map((d) => d.name).join(', '), docs, sections: [
    { kind: 'items', title: L('Documents', '文書'), items: docs.map((d) => ({ title: d.name, file: d.name.replace(/\.[^.]+$/, ''), sub: d.ver, html: html(d), text: txt(d), images: d.pics.filter((p) => /^image\/(png|jpeg|gif)/.test(p.type)), files: d.pics.filter((p) => !/^image\/(png|jpeg|gif)/.test(p.type)) })), actions: [[L('Word file (.docx)', 'Word（.docx）'), L('Text and tables as lines', '文字と、表は行の形で'), (c) => (docs.length === 1 ? c.save(docs[0].name.replace(/\.[^.]+$/, '') + '.docx', docxBlob(blocks(docs[0]), docs[0].name)) : c.save('HWP documents.docx', docxBlob(docs.flatMap((d) => [{ type: 'h1', runs: [{ text: d.name }] }, ...blocks(d)]), 'HWP'))), true]] },
    ...tabs.slice(0, 12),
    overview(L('Overview', 'まとめ'), [[L('Documents', '文書'), docs.length], [L('Paragraphs', '段落'), docs.reduce((a, d) => a + d.blocks.filter((b) => b.t === 'p').length, 0)], [L('Tables', '表'), docs.reduce((a, d) => a + d.blocks.filter((b) => b.t === 'table').length, 0)], [L('Pictures', '画像'), docs.reduce((a, d) => a + d.pics.length, 0)]]),
  ] };
}
