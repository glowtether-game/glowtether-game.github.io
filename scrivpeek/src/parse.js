// Scrivener projects (.scriv folder or zip, versions 2 and 3): binder, text (RTF), synopses and notes.
import { bytesOf, textOf, expand, parseXml, first, kids, childText, parseDate, ymdhm } from '../vendor/util.js';
import { overview, filesSec, asFile, top } from '../vendor/kit.js';
import { docxBlob } from '../vendor/docx.js';
import { readRtf, toHtml, toText, toDocxBlocks } from '../vendor/rtf.js';
export async function build(list, L) {
  const fs = await expand(list, (p) => !/\/(Snapshots|QuickLook)\/|\.DS_Store$/i.test(p)); const px = fs.find((f) => /\.scrivx$/i.test(f.path)); if (!px) return null;
  const root = px.path.replace(/[^/]*$/, ''); const map = new Map(fs.map((f) => [f.path.slice(root.length).toLowerCase(), f]));
  const doc = parseXml(await textOf(px.file)); const binder = first(doc, 'Binder'); if (!binder) return null; const name = px.path.split('/').pop().replace(/\.scrivx$/i, '');
  const get = async (...ps) => { for (const p of ps) { const f = map.get(p.toLowerCase()); if (f) return f; } return null; }; const docs = [], files = [];
  const rtf = async (f) => { if (!f) return null; try { return readRtf(await bytesOf(f.file)); } catch (e) { return null; } };
  async function walk(n, depth, trail, draft) {
    const id = n.attrs.UUID || n.attrs.ID, type = n.attrs.Type || 'Text', title = childText({ kids: kids(n, 'Title') }, 'Title') || L('Untitled', '無題'); const inDraft = draft || type === 'DraftFolder';
    const v3 = `files/data/${id}/`, v2 = 'files/docs/'; const d = await rtf(await get(v3 + 'content.rtf', `${v2}${id}.rtf`)); const sy = await get(v3 + 'synopsis.txt', `${v2}${id}_synopsis.txt`); const no = await rtf(await get(v3 + 'notes.rtf', `${v2}${id}_notes.rtf`));
    const text = d ? toText(d) : ''; const words = text.split(/\s+/).filter(Boolean).length; const meta = kids(n, 'MetaData')[0]; const inc = meta ? childText(meta, 'IncludeInCompile') : '';
    const synopsis = sy ? (await textOf(sy.file)).trim() : '', notes = no ? toText(no).trim() : '';
    for (const [k, f] of map) { const m = k.match(/^files\/(?:data\/([^/]+)\/content|docs\/(\d+))\.(?!rtf|txt|comments|styles|xml|links)([a-z0-9]+)$/); if (m && String(m[1] || m[2]) === String(id).toLowerCase()) files.push(asFile(`${title}.${m[3]}`, await bytesOf(f.file))); }
    docs.push({ title: '\u2003'.repeat(Math.min(depth, 6)) + title, name: title, file: `${String(docs.length + 1).padStart(3, '0')} ${title}`, type, depth, inDraft, inc: inc !== 'No', d, words, synopsis, notes, html: `${synopsis ? `<blockquote>${synopsis.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</blockquote>` : ''}${d ? toHtml(d) : ''}${notes ? `<hr><h3>${L('Notes', 'メモ')}</h3><pre>${notes.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</pre>` : ''}`, text, sub: [/folder/i.test(type) ? L('Folder', 'フォルダー') : '', words ? `${words} ${L('words', '語')}` : ''].filter(Boolean).join(' · '), meta: [[L('Place', '場所'), trail.join(' › ') || '—'], [L('Words', '単語数'), words], [L('Modified', '更新'), ymdhm(parseDate(n.attrs.Modified)) || '—']] });
    const ch = kids(n, 'Children')[0]; for (const k of ch ? kids(ch, 'BinderItem') : []) await walk(k, depth + 1, [...trail, title], inDraft);
  }
  for (const k of kids(binder, 'BinderItem')) await walk(k, 0, [], false);
  const ms = docs.filter((x) => x.inDraft && x.inc && x.type !== 'DraftFolder'); const mw = ms.reduce((a, x) => a + x.words, 0);
  const manuscript = () => ms.flatMap((x) => [{ type: x.depth <= 1 ? 'h1' : 'h2', runs: [{ text: x.name }] }, ...(x.d ? toDocxBlocks(x.d).map((b) => (/^h\d/.test(b.type) ? { ...b, type: 'h3' } : b)) : [])]);
  return { title: name, manuscript, sections: [
    { kind: 'items', title: L('Binder', 'バインダー'), items: docs, listCols: [[L('Title', 'タイトル'), (x) => x.name], [L('Words', '単語数'), (x) => x.words], [L('Synopsis', 'あらすじ'), (x) => x.synopsis]], actions: [[L('The whole manuscript as Word (.docx)', '原稿全体を Word で（.docx）'), L('The Draft folder in order, with titles', 'ドラフトフォルダーの順に、見出しつきで'), (c) => c.save(name + '.docx', docxBlob(manuscript(), name)), true]] },
    filesSec(L('Research files', '資料のファイル'), files),
    overview(L('Overview', 'まとめ'), [[L('Words in the manuscript', '原稿の単語数'), mw], [L('Documents', '文書'), docs.length], [L('With a synopsis', 'あらすじつき'), docs.filter((x) => x.synopsis).length], [L('Research files', '資料のファイル'), files.length]], [], [{ title: L('Longest documents (words)', '長い文書（単語数）'), rows: top(ms, (x) => x.name, (x) => x.words) }]),
  ] };
}
