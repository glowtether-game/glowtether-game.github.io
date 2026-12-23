// RTF documents (WordPad, TextEdit, old Word, many apps' "export as RTF"): text with bold / italic / underline, headings by size,
// lists, tables, links and embedded PNG / JPEG pictures, decoded with the document's code page and \u Unicode escapes.
import { bytesOf, base, td } from '../vendor/util.js';

const SKIP = new Set(['fonttbl', 'colortbl', 'stylesheet', 'listtable', 'listoverridetable', 'revtbl', 'rsidtbl', 'generator', 'xmlnstbl', 'mmathPr', 'themedata', 'colorschememapping', 'datastore', 'latentstyles', 'header', 'footer', 'headerl', 'headerr', 'headerf', 'footerl', 'footerr', 'footerf', 'fldinst', 'bkmkstart', 'bkmkend', 'object', 'objdata', 'nonshppict', 'pgdsctbl', 'filetbl', 'factoidname', 'userprops', 'ftnsep', 'ftnsepc', 'aftnsep', 'aftnsepc', 'xe', 'tc', 'listtext']);
const CP = { 1252: 'windows-1252', 1250: 'windows-1250', 1251: 'windows-1251', 1253: 'windows-1253', 1254: 'windows-1254', 1255: 'windows-1255', 1256: 'windows-1256', 1257: 'windows-1257', 1258: 'windows-1258', 932: 'shift_jis', 936: 'gbk', 949: 'euc-kr', 950: 'big5', 874: 'windows-874', 10000: 'macintosh', 437: 'ibm437', 850: 'ibm850', 866: 'ibm866' };
const CHARSET = { 0: 1252, 128: 932, 129: 949, 134: 936, 136: 950, 161: 1253, 162: 1254, 177: 1255, 178: 1256, 186: 1257, 204: 1251, 222: 874, 238: 1250, 77: 10000 };
export function readRtf(src) {
  const s = typeof src === 'string' ? src : td(src, 'latin1'); if (!/^\{\\rtf/.test(s)) return null;
  let cp = 1252; const fonts = {}; const info = {}; const images = [];
  const blocks = []; let para = { runs: [] }; let row = null, cell = null;
  const st = [{ b: false, i: false, u: false, fs: 24, uc: 1, skip: false, font: null, dest: null, href: null }];
  let pend = []; // pending code-page bytes
  const cur = () => st[st.length - 1];
  const decodeBytes = () => { if (!pend.length) return; const f = cur(); const c = f.font != null && fonts[f.font] != null ? fonts[f.font] : cp; let enc = CP[c] || 'windows-1252'; let t; try { t = new TextDecoder(enc).decode(new Uint8Array(pend)); } catch (e) { t = new TextDecoder('windows-1252').decode(new Uint8Array(pend)); } pend = []; emit(t, true); };
  const emit = (t, raw) => { if (!raw) decodeBytes(); const f = cur(); if (f.skip) { if (f.dest === 'fldinst') f.buf = (f.buf || '') + t; else if (f.dest === 'pict') f.hex = (f.hex || '') + t; else if (f.dest === 'fontname') f.fname = (f.fname || '') + t; else if (f.dest === 'infofield') info[f.field] = (info[f.field] || '') + t; return; } const target = cell || para; const last = target.runs[target.runs.length - 1]; const style = { b: f.b, i: f.i, u: f.u, fs: f.fs, href: f.fieldBox?.href || f.href || null }; if (last && last.b === style.b && last.i === style.i && last.u === style.u && last.fs === style.fs && last.href === style.href) last.text += t; else target.runs.push({ text: t, ...style }); };
  const endPara = () => { decodeBytes(); if (cell) { cell.runs.push({ text: '\n' }); return; } const p = para; para = { runs: [] }; const txt = p.runs.map((r) => r.text).join(''); if (!txt.trim() && !p.img) { if (blocks.length && blocks[blocks.length - 1].type !== 'gap') blocks.push({ type: 'gap', runs: [] }); return; } const big = Math.max(...p.runs.filter((r) => r.text.trim()).map((r) => r.fs || 24)); const allBold = p.runs.filter((r) => r.text.trim()).every((r) => r.b); p.type = p.list ? 'li' : big >= 36 ? 'h1' : big >= 30 ? 'h2' : big >= 27 || (allBold && txt.length < 80 && big > 24) ? 'h3' : 'p'; blocks.push(p); };
  let i = 0; const n = s.length;
  while (i < n) {
    const c = s[i];
    if (c === '{') { decodeBytes(); st.push({ ...cur(), dest: cur().skip ? cur().dest : null, buf: undefined, hex: undefined, fname: undefined }); i++; if (s[i] === '\\' && s[i + 1] === '*') { cur().skip = true; cur().dest = cur().dest || 'star'; i += 2; } continue; }
    if (c === '}') { decodeBytes(); const f = st.pop(); if (!st.length) break;
      if (f.dest === 'fldinst' && f.buf) { const m = f.buf.match(/HYPERLINK\s+"([^"]+)"/); if (m && f.fieldBox) f.fieldBox.href = m[1]; }
      if (f.dest === 'fontname' && f.fontNum != null) fonts[f.fontNum] = f.fontCp ?? cp;
      if (f.dest === 'pict' && f.hex && (f.ptype === 'png' || f.ptype === 'jpeg')) { const h = f.hex.replace(/[^0-9a-f]/gi, ''); const u = new Uint8Array(h.length >> 1); for (let k = 0; k < u.length; k++) u[k] = parseInt(h.substr(k * 2, 2), 16); images.push({ name: `picture ${images.length + 1}.${f.ptype === 'png' ? 'png' : 'jpg'}`, data: u, type: f.ptype === 'png' ? 'image/png' : 'image/jpeg' }); (cell || para).runs.push({ text: '', img: images.length - 1 }); para.img = true; }
      i++; continue; }
    if (c === '\\') {
      const m = /^\\([a-zA-Z]+)(-?\d+)? ?/.exec(s.slice(i, i + 40));
      if (m) { i += m[0].length; const w = m[1], arg = m[2] != null ? +m[2] : null; const f = cur();
        if (f.dest === 'fonttbl' || f.dest === 'fontname') { if (w === 'f') { f.dest = 'fontname'; f.skip = true; f.fontNum = arg; } else if (w === 'fcharset') f.fontCp = CHARSET[arg] ?? cp; else if (w === 'cpg') f.fontCp = arg; continue; }
        switch (w) {
          case 'ansicpg': cp = arg; break; case 'mac': cp = 10000; break; case 'pc': cp = 437; break; case 'pca': cp = 850; break;
          case 'par': case 'sect': endPara(); break; case 'line': emit('\n'); break; case 'tab': emit('\t'); break; case 'page': endPara(); blocks.push({ type: 'break', runs: [] }); break;
          case 'b': f.b = arg !== 0; break; case 'i': f.i = arg !== 0; break; case 'ul': f.u = arg !== 0; break; case 'ulnone': f.u = false; break; case 'fs': f.fs = arg; break; case 'f': decodeBytes(); f.font = arg; break;
          case 'plain': f.b = f.i = f.u = false; f.fs = 24; break; case 'pard': para.list = false; break;
          case 'uc': f.uc = arg; break;
          case 'u': { emit(String.fromCharCode(arg < 0 ? arg + 65536 : arg)); let skipN = f.uc; while (skipN > 0 && i < n) { if (s[i] === '\\' && s[i + 1] === "'") { i += 4; } else if (s[i] === '\\' || s[i] === '{' || s[i] === '}') break; else i++; skipN--; } break; }
          case 'emdash': emit('—'); break; case 'endash': emit('–'); break; case 'bullet': emit('•'); break; case 'lquote': emit('‘'); break; case 'rquote': emit('’'); break; case 'ldblquote': emit('“'); break; case 'rdblquote': emit('”'); break; case 'emspace': case 'enspace': case 'qmspace': emit(' '); break;
          case 'pntext': case 'pnlvlblt': case 'ls': case 'ilvl': para.list = true; if (w === 'pntext') { f.skip = true; f.dest = 'pntext'; } break;
          case 'field': f.fieldBox = { href: null }; break; case 'fldrslt': f.skip = false; break; case 'fldinst': f.skip = true; f.dest = 'fldinst'; break;
          case 'pict': f.skip = true; f.dest = 'pict'; break; case 'pngblip': f.ptype = 'png'; break; case 'jpegblip': f.ptype = 'jpeg'; break; case 'wmetafile': case 'emfblip': case 'macpict': case 'dibitmap': case 'wbitmap': f.ptype = 'other'; break;
          case 'info': f.skip = true; f.dest = 'info'; break; case 'title': case 'author': case 'subject': case 'company': case 'operator': case 'keywords': f.skip = true; f.dest = 'infofield'; f.field = w; break;
          case 'trowd': if (!row) { endPara(); row = { cells: [] }; } break; case 'cell': decodeBytes(); if (row) { row.cells.push(cell || { runs: [] }); cell = { runs: [] }; } break;
          case 'intbl': if (!cell) cell = { runs: [] }; break;
          case 'row': if (row) { while (blocks.length && blocks[blocks.length - 1].type === 'gap' && blocks[blocks.length - 2]?.type === 'table') blocks.pop(); const last = blocks[blocks.length - 1]; if (last && last.type === 'table') last.rows.push(row.cells); else blocks.push({ type: 'table', rows: [row.cells], runs: [] }); row = null; cell = null; } break;
          default: if (SKIP.has(w)) { f.skip = true; f.dest = w === 'fonttbl' ? 'fonttbl' : w; }
        }
        continue; }
      const nx = s[i + 1];
      if (nx === "'") { pend.push(parseInt(s.substr(i + 2, 2), 16)); if (cur().skip && cur().dest !== 'fldinst' && cur().dest !== 'infofield' && cur().dest !== 'fontname') pend = []; i += 4; continue; }
      if (nx === '\\' || nx === '{' || nx === '}') { emit(nx); i += 2; continue; }
      if (nx === '~') { emit('\u00a0'); i += 2; continue; } if (nx === '-' || nx === '_') { i += 2; continue; }
      if (nx === '\n' || nx === '\r') { endPara(); i += 2; continue; }
      if (nx === '*') { cur().skip = true; i += 2; continue; }
      i += 2; continue;
    }
    if (c === '\r' || c === '\n') { i++; continue; }
    emit(c); i++;
  }
  endPara();
  const out = blocks.filter((b, k) => !(b.type === 'gap' && (k === 0 || k === blocks.length - 1)));
  for (const b of out) b.runs = b.runs.map((r) => ({ ...r, text: r.text.replace(/\u0000/g, '') }));
  return { blocks: out, images, info, codepage: cp };
}
const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const runHtml = (r, imgs) => { if (r.img != null) { const im = imgs[r.img]; return `<img alt="" src="data:${im.type};base64,${btoa(String.fromCharCode(...im.data))}">`; } let h = esc(r.text).replace(/\n/g, '<br>').replace(/\t/g, '&emsp;'); if (r.b) h = `<b>${h}</b>`; if (r.i) h = `<i>${h}</i>`; if (r.u && !r.href) h = `<u>${h}</u>`; if (r.href) h = `<a href="${esc(r.href)}">${h}</a>`; return h; };
export function toHtml(d) {
  let html = ''; let inList = false;
  for (const b of d.blocks) {
    if (b.type !== 'li' && inList) { html += '</ul>'; inList = false; }
    if (b.type === 'gap') continue; if (b.type === 'break') { html += '<hr>'; continue; }
    if (b.type === 'table') { html += '<table>' + b.rows.map((r) => '<tr>' + r.map((c) => `<td>${c.runs.map((x) => runHtml(x, d.images)).join('').replace(/<br>$/, '')}</td>`).join('') + '</tr>').join('') + '</table>'; continue; }
    const inner = b.runs.map((r) => runHtml(r, d.images)).join('');
    if (b.type === 'li') { if (!inList) { html += '<ul>'; inList = true; } html += `<li>${inner.replace(/^(•|·|\d+[.)])\s*/, '')}</li>`; continue; }
    html += `<${b.type}>${inner}</${b.type}>`;
  }
  return html + (inList ? '</ul>' : '');
}
export const toText = (d) => d.blocks.map((b) => (b.type === 'gap' ? '' : b.type === 'table' ? b.rows.map((r) => r.map((c) => c.runs.map((x) => x.text).join('').trim()).join('\t')).join('\n') : b.runs.map((r) => r.text).join(''))).join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
export const toDocxBlocks = (d) => d.blocks.filter((b) => b.type !== 'gap').flatMap((b) => (b.type === 'table' ? b.rows.map((r) => ({ type: 'p', runs: [{ text: r.map((c) => c.runs.map((x) => x.text).join('').trim()).join('  |  ') }] })) : [{ type: b.type, runs: b.runs.filter((r) => r.img == null).map((r) => ({ text: r.text, b: r.b, i: r.i, u: r.u, href: r.href })) }]));
export async function parse(list) {
  const out = [];
  for (const { path, file } of list) { if (!/\.(rtf|doc|wri)$/i.test(path)) continue; const d = readRtf(await bytesOf(file)); if (d) out.push({ ...d, file: base(path), words: toText(d).split(/\s+/).filter(Boolean).length }); }
  return out.length ? out : null;
}
