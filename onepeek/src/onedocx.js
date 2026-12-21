// Onepeek: a small Word (.docx) writer for OneNote pages: headings, paragraphs with bold / italic / underline /
// strike-through / links, lists, check boxes, tables and pictures (PNG, JPEG, GIF). Returns the .docx as Uint8Array.
// pages: [{ title, blocks }]; picture(src, pageIndex) -> Uint8Array | null gives the bytes of a picture of that page.
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const te = new TextEncoder();

/** Width and height in pixels of a PNG, JPEG or GIF, or null. */
export function imageSize(u8) {
  if (!u8 || u8.length < 24) return null;
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8[0] === 0x89 && u8[1] === 0x50 && u8[2] === 0x4e && u8[3] === 0x47) return { type: 'png', w: dv.getUint32(16), h: dv.getUint32(20) };
  if (u8[0] === 0x47 && u8[1] === 0x49 && u8[2] === 0x46) return { type: 'gif', w: dv.getUint16(6, true), h: dv.getUint16(8, true) };
  if (u8[0] === 0xff && u8[1] === 0xd8) {
    let i = 2;
    while (i + 9 < u8.length) {
      if (u8[i] !== 0xff) { i++; continue; }
      const m = u8[i + 1];
      if (m === 0xd8 || m === 0x01 || (m >= 0xd0 && m <= 0xd7)) { i += 2; continue; }
      const len = dv.getUint16(i + 2);
      if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { type: 'jpeg', h: dv.getUint16(i + 5), w: dv.getUint16(i + 7) };
      i += 2 + len;
    }
  }
  return null;
}

export function docxBytes(pages, zipSync, picture = () => null, title = 'OneNote') {
  const rels = []; // [id, type, target, external]
  const media = {};
  let nPic = 0, cur = 0;
  const run = (r) => {
    const pr = `${r.b ? '<w:b/>' : ''}${r.i ? '<w:i/>' : ''}${r.s ? '<w:strike/>' : ''}${r.u || r.href ? '<w:u w:val="single"/>' : ''}${r.href ? '<w:color w:val="1D4ED8"/>' : ''}${r.sup ? '<w:vertAlign w:val="superscript"/>' : r.sub ? '<w:vertAlign w:val="subscript"/>' : ''}${r.gray ? '<w:color w:val="6B7280"/>' : ''}`;
    const body = String(r.text ?? '').split('\n').map((p, k) => `${k ? '<w:br/>' : ''}<w:t xml:space="preserve">${esc(p)}</w:t>`).join('');
    const x = `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ''}${body}</w:r>`;
    if (!r.href || !/^(https?:|mailto:)/i.test(r.href)) return x;
    const id = `rIdL${rels.length + 1}`; rels.push([id, 'hyperlink', r.href, true]);
    return `<w:hyperlink r:id="${id}">${x}</w:hyperlink>`;
  };
  const p = (runs, ppr = '') => `<w:p>${ppr ? `<w:pPr>${ppr}</w:pPr>` : ''}${runs.map(run).join('')}</w:p>`;
  const pic = (b, maxW) => {
    const bytes = picture(b.src, cur);
    const sz = imageSize(bytes);
    if (!sz) return p([{ text: `[${b.alt || decodeURIComponent(b.src.split('/').pop())}]`, gray: true }]);
    nPic++;
    const name = `image${nPic}.${sz.type === 'jpeg' ? 'jpg' : sz.type}`;
    media[`word/media/${name}`] = bytes;
    const id = `rIdP${nPic}`; rels.push([id, 'image', `media/${name}`, false]);
    let w = b.width || sz.w, h = sz.h * (w / sz.w);
    if (w > maxW) { h *= maxW / w; w = maxW; }
    const cx = Math.round(w * 9525), cy = Math.round(h * 9525);
    return `<w:p><w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${cx}" cy="${cy}"/><wp:docPr id="${nPic}" name="Picture ${nPic}" descr="${esc(b.alt)}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${nPic}" name="${name}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="${id}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`;
  };
  const blocks = (bs, maxW) => bs.map((b) => {
    const ind = (lvl) => `<w:ind w:left="${360 + 360 * (lvl || 0)}" w:hanging="280"/>`;
    switch (b.type) {
      case 'title': return p(b.runs, '<w:pStyle w:val="Title"/>');
      case 'h1': case 'h2': case 'h3': return p(b.runs, `<w:pStyle w:val="Heading${b.type[1]}"/>`);
      case 'h4': case 'h5': case 'h6': return p(b.runs, '<w:pStyle w:val="Heading3"/>');
      case 'li': return p([{ text: b.ordered ? `${b.n || 1}. ` : '• ' }, ...b.runs], ind(b.level));
      case 'check': return p([{ text: b.checked ? '☑ ' : '☐ ' }, ...b.runs], ind(b.level));
      case 'img': return pic(b, maxW);
      case 'file': return p([{ text: `[${decodeURIComponent(b.src.split('/').pop())}]`, gray: true }]);
      case 'ink': return p([{ text: b.text ? `(handwriting: ${b.text})` : '(handwriting)', gray: true }]);
      case 'table': {
        const w = Math.max(1, ...b.rows.map((r) => r.length));
        const cw = Math.floor(9638 / w);
        const rows = b.rows.map((r) => `<w:tr>${Array.from({ length: w }, (_, k) => `<w:tc><w:tcPr><w:tcW w:w="${cw}" w:type="dxa"/></w:tcPr>${(r[k] && r[k].length ? blocks(r[k], maxW / w) : '') || '<w:p/>'}</w:tc>`).join('')}</w:tr>`).join('');
        return `<w:tbl><w:tblPr><w:tblStyle w:val="TableGrid"/><w:tblW w:w="0" w:type="auto"/><w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((s) => `<w:${s} w:val="single" w:sz="4" w:space="0" w:color="A3A3A3"/>`).join('')}</w:tblBorders></w:tblPr><w:tblGrid>${`<w:gridCol w:w="${cw}"/>`.repeat(w)}</w:tblGrid>${rows}</w:tbl><w:p/>`;
      }
      default: return b.runs ? p(b.runs) : '';
    }
  }).join('');
  const body = pages.map((pg, k) => { cur = k; return (k ? '<w:p><w:r><w:br w:type="page"/></w:r></w:p>' : '') + blocks(pg.blocks, 640); }).join('');
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const heading = (id, name, size, lvl) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/>${lvl != null ? `<w:outlineLvl w:val="${lvl}"/>` : ''}</w:pPr><w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr></w:style>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Yu Gothic"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${heading('Title', 'Title', 40, 0)}${heading('Heading1', 'heading 1', 32, 1)}${heading('Heading2', 'heading 2', 28, 2)}${heading('Heading3', 'heading 3', 24, 3)}
<w:style w:type="table" w:styleId="TableGrid"><w:name w:val="Table Grid"/><w:tblPr><w:tblCellMar><w:left w:w="80" w:type="dxa"/><w:right w:w="80" w:type="dxa"/></w:tblCellMar></w:tblPr></w:style></w:styles>`;
  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${rels.map(([id, type, target, ext]) => `<Relationship Id="${id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/${type}" Target="${esc(target)}"${ext ? ' TargetMode="External"' : ''}/>`).join('')}</Relationships>`;
  const files = {
    '[Content_Types].xml': te.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="png" ContentType="image/png"/><Default Extension="jpg" ContentType="image/jpeg"/><Default Extension="gif" ContentType="image/gif"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`),
    '_rels/.rels': te.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`),
    'docProps/core.xml': te.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(title)}</dc:title><dc:creator></dc:creator></cp:coreProperties>`),
    'word/document.xml': te.encode(doc), 'word/styles.xml': te.encode(styles), 'word/_rels/document.xml.rels': te.encode(docRels),
    ...Object.fromEntries(Object.entries(media).map(([k, v]) => [k, [v, { level: 0 }]])),
  };
  return zipSync(files, { level: 6 });
}
