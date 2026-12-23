// A small Word (.docx) writer: headings, paragraphs with bold / italic / links, lists, check boxes, page breaks.
// blocks: [{ type: 'h1'|'h2'|'h3'|'p'|'li'|'check'|'quote'|'code'|'break'|'meta', runs: [{ text, b, i, u, href }], level?, checked? }]
import { zipSync, strToU8 } from './fflate.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');

export function docxBlob(blocks, title = 'Notes') {
  const rels = []; // hyperlinks
  const run = (r) => {
    const pr = `${r.b ? '<w:b/>' : ''}${r.i ? '<w:i/>' : ''}${r.u || r.href ? '<w:u w:val="single"/>' : ''}${r.href ? '<w:color w:val="1D4ED8"/>' : ''}${r.mono ? '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>' : ''}${r.gray ? '<w:color w:val="6B7280"/><w:sz w:val="18"/>' : ''}`;
    const parts = String(r.text ?? '').split('\n');
    const body = parts.map((p, k) => `${k ? '<w:br/>' : ''}<w:t xml:space="preserve">${esc(p)}</w:t>`).join('');
    const x = `<w:r>${pr ? `<w:rPr>${pr}</w:rPr>` : ''}${body}</w:r>`;
    if (!r.href) return x;
    rels.push(r.href); return `<w:hyperlink r:id="rIdL${rels.length}">${x}</w:hyperlink>`;
  };
  const para = (b) => {
    if (b.type === 'break') return '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
    const style = { h1: 'Heading1', h2: 'Heading2', h3: 'Heading3', quote: 'Quote', code: 'Code' }[b.type];
    const ind = b.type === 'li' || b.type === 'check' ? `<w:ind w:left="${360 + 360 * (b.level || 0)}" w:hanging="280"/>` : '';
    const prefix = b.type === 'li' ? [{ text: (b.ordered ? `${b.n}. ` : '• ') }] : b.type === 'check' ? [{ text: b.checked ? '☑ ' : '☐ ' }] : [];
    const runs = [...prefix, ...(b.runs || [])];
    if (b.type === 'meta') runs.forEach((r) => { r.gray = true; });
    return `<w:p>${style || ind ? `<w:pPr>${style ? `<w:pStyle w:val="${style}"/>` : ''}${ind}</w:pPr>` : ''}${runs.map(run).join('')}</w:p>`;
  };
  const body = blocks.map(para).join('');
  const doc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr></w:body></w:document>`;
  const heading = (id, name, size) => `<w:style w:type="paragraph" w:styleId="${id}"><w:name w:val="${name}"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="240" w:after="80"/><w:outlineLvl w:val="${id.slice(-1) - 1}"/></w:pPr><w:rPr><w:b/><w:sz w:val="${size}"/></w:rPr></w:style>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:eastAsia="Yu Gothic"/><w:sz w:val="22"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="100" w:line="276" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style>${heading('Heading1', 'heading 1', 34)}${heading('Heading2', 'heading 2', 28)}${heading('Heading3', 'heading 3', 24)}
<w:style w:type="paragraph" w:styleId="Quote"><w:name w:val="Quote"/><w:basedOn w:val="Normal"/><w:pPr><w:ind w:left="567"/></w:pPr><w:rPr><w:i/><w:color w:val="555555"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Code"><w:name w:val="Code"/><w:basedOn w:val="Normal"/><w:pPr><w:spacing w:after="0"/><w:shd w:val="clear" w:color="auto" w:fill="F1F3F6"/></w:pPr><w:rPr><w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/><w:sz w:val="19"/></w:rPr></w:style></w:styles>`;
  const docRels = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdS" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>${rels.map((h, k) => `<Relationship Id="rIdL${k + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink" Target="${esc(h)}" TargetMode="External"/>`).join('')}</Relationships>`;
  const files = {
    '[Content_Types].xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`),
    '_rels/.rels': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/></Relationships>`),
    'docProps/core.xml': strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${esc(title)}</dc:title><dc:creator></dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().slice(0, 19)}Z</dcterms:created></cp:coreProperties>`),
    'word/document.xml': strToU8(doc), 'word/styles.xml': strToU8(styles), 'word/_rels/document.xml.rels': strToU8(docRels),
  };
  return new Blob([zipSync(files, { level: 6 })], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
}


