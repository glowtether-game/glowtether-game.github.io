// Blog exports: WordPress WXR (.xml, Tools › Export) and Blogger (Takeout feed.atom or the old blog-*.xml Atom export).
// Posts and pages with categories, tags, comments and image links; Markdown with front matter for Hugo, Jekyll, Astro or Obsidian.
import { textOf, expand, base, parseXml, all, first, kids, text, childText, local, htmlText, tally, byCount, byKey, parseDate } from '../vendor/util.js';

export function readWxr(xml) {
  const doc = parseXml(xml); const ch = first(first(doc, 'rss') || doc, 'channel'); if (!ch) return null;
  const site = { title: childText(ch, 'title'), url: childText(ch, 'link') };
  const items = kids(ch, 'item').map((it) => {
    const ct = (n) => text(kids(it).find((k) => k.name === n) || '').trim();
    const cats = kids(it, 'category'); const comments = kids(it).filter((k) => k.name === 'wp:comment').map((c) => ({ author: childText(c, 'comment_author'), date: parseDate(childText(c, 'comment_date_gmt') || childText(c, 'comment_date')), text: childText(c, 'comment_content'), approved: childText(c, 'comment_approved') === '1' }));
    return { kind: ct('wp:post_type'), id: ct('wp:post_id'), title: childText(it, 'title'), link: childText(it, 'link'), slug: ct('wp:post_name'), date: parseDate((ct('wp:post_date_gmt') && ct('wp:post_date_gmt') !== '0000-00-00 00:00:00' ? ct('wp:post_date_gmt') + 'Z' : ct('wp:post_date')).replace(' ', 'T')), status: ct('wp:status'), author: ct('dc:creator'), html: ct('content:encoded'), excerpt: ct('excerpt:encoded'), categories: cats.filter((c) => c.attrs.domain === 'category').map((c) => text(c).trim()), tags: cats.filter((c) => c.attrs.domain === 'post_tag').map((c) => text(c).trim()), comments, attachment: ct('wp:attachment_url') };
  });
  return { site, items };
}
export function readAtom(xml) {
  const doc = parseXml(xml); const feed = first(doc, 'feed'); if (!feed) return null;
  const site = { title: childText(feed, 'title'), url: (kids(feed, 'link').find((l) => l.attrs.rel === 'alternate') || {}).attrs?.href || '' };
  const entries = kids(feed, 'entry'); const posts = []; const comments = {};
  for (const e of entries) {
    const cats = kids(e, 'category'); const kind = (cats.find((c) => /#kind$/.test(c.attrs.scheme || '')) || {}).attrs?.term || childText(e, 'type') || '';
    const k = /comment/i.test(kind) ? 'comment' : /page/i.test(kind) ? 'page' : /post/i.test(kind) || !kind ? 'post' : 'other';
    const html = text(first(e, 'content') || '').trim(); const link = (kids(e, 'link').find((l) => l.attrs.rel === 'alternate') || {}).attrs?.href || '';
    if (k === 'comment') { const parent = first(e, 'in-reply-to')?.attrs?.ref || childText(e, 'parent'); (comments[parent] ||= []).push({ author: childText(first(e, 'author') || {}, 'name'), date: parseDate(childText(e, 'published')), text: htmlText(html), approved: true }); continue; }
    if (k === 'other') continue;
    const status = /draft|yes/i.test(childText(first(e, 'control') || {}, 'draft')) || /DRAFT/.test(childText(e, 'status')) ? 'draft' : /DELETED|SOFT_TRASHED/.test(childText(e, 'status')) ? 'trash' : 'publish';
    posts.push({ kind: k, id: childText(e, 'id'), title: childText(e, 'title'), link, slug: link.split('/').pop().replace(/\.html$/, ''), date: parseDate(childText(e, 'published')), status, author: childText(first(e, 'author') || {}, 'name'), html, excerpt: '', categories: [], tags: cats.filter((c) => !/#kind$/.test(c.attrs.scheme || '') && c.attrs.term).map((c) => c.attrs.term), comments: [] });
  }
  for (const p of posts) p.comments = comments[p.id] || [];
  return { site, items: posts };
}
/** small HTML -> Markdown for blog posts (headings, paragraphs, lists, links, images, emphasis, code, quotes, tables as HTML) */
export function toMd(html) {
  const doc = parseXml(String(html || '').replace(/\r\n/g, '\n').replace(/<!--[\s\S]*?-->/g, ''), { html: true });
  const inl = (n) => (typeof n === 'string' ? n.replace(/\s+/g, ' ').replace(/([*_`\[\]])/g, '\\$1') : node(n, true));
  function node(n, inline) {
    const nm = local(n.name || '').toLowerCase(); const ch = () => (n.kids || []).map(inl).join('');
    switch (nm) {
      case 'h1': case 'h2': case 'h3': case 'h4': case 'h5': case 'h6': return `\n\n${'#'.repeat(+nm[1])} ${ch().trim()}\n\n`;
      case 'p': case 'div': case 'figure': case 'section': return `\n\n${ch().trim()}\n\n`;
      case 'br': return '  \n';
      case 'strong': case 'b': { const s = ch().trim(); return s ? `**${s}**` : ''; }
      case 'em': case 'i': { const s = ch().trim(); return s ? `*${s}*` : ''; }
      case 'code': return '`' + text(n) + '`';
      case 'pre': return '\n\n```\n' + text(n).replace(/\n+$/, '') + '\n```\n\n';
      case 'a': { const s = ch().trim(); return n.attrs.href ? `[${s || n.attrs.href}](${n.attrs.href})` : s; }
      case 'img': return `![${n.attrs.alt || ''}](${n.attrs.src || ''})`;
      case 'blockquote': return '\n\n' + ch().trim().split('\n').map((l) => '> ' + l).join('\n') + '\n\n';
      case 'ul': case 'ol': return '\n\n' + kids(n).filter((k) => local(k.name).toLowerCase() === 'li').map((li, i) => (nm === 'ol' ? `${i + 1}. ` : '- ') + (li.kids || []).map(inl).join('').trim().replace(/\n+/g, '\n   ')).join('\n') + '\n\n';
      case 'hr': return '\n\n---\n\n';
      case 'figcaption': return `\n\n*${ch().trim()}*\n\n`;
      case 'table': return '\n\n' + `<table>${(n.kids || []).map((k) => toHtmlKeep(k)).join('')}</table>` + '\n\n';
      case 'script': case 'style': return '';
      default: return ch();
    }
  }
  const toHtmlKeep = (k) => (typeof k === 'string' ? k : `<${k.name}>${(k.kids || []).map(toHtmlKeep).join('')}</${k.name}>`);
  // WordPress without blocks keeps paragraphs as blank lines
  const body = (doc.kids || []).map((k) => (typeof k === 'string' ? k.split(/\n{2,}/).map((s) => s.trim()).filter(Boolean).map((s) => s.replace(/\n/g, '  \n')).join('\n\n') : node(k))).join('');
  return body.replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
const yq = (s) => JSON.stringify(String(s ?? ''));
export function frontMatter(p) { return `---\ntitle: ${yq(p.title)}\ndate: ${p.date && !isNaN(p.date) ? p.date.toISOString() : ''}\nslug: ${yq(p.slug)}\n${p.categories.length ? `categories: [${p.categories.map(yq).join(', ')}]\n` : ''}${p.tags.length ? `tags: [${p.tags.map(yq).join(', ')}]\n` : ''}${p.status !== 'publish' ? `draft: true\n` : ''}${p.link ? `original: ${yq(p.link)}\n` : ''}---\n\n`; }
export const images = (html) => [...String(html || '').matchAll(/<img[^>]+src=["']([^"']+)["']/gi)].map((m) => m[1]);
export async function parse(list) {
  const files = await expand(list, (p) => /\.(xml|atom)$/i.test(p));
  const blogs = [];
  for (const { path, file } of files) { const x = await textOf(file); const r = /<rss[\s>]/.test(x.slice(0, 3000)) ? readWxr(x) : /<feed[\s>]/.test(x.slice(0, 3000)) ? readAtom(x) : null; if (r) blogs.push({ ...r, file: base(path) }); }
  if (!blogs.length) return null;
  const items = blogs.flatMap((b) => b.items.map((i) => ({ ...i, blog: b.site.title })));
  const posts = items.filter((i) => i.kind === 'post' || i.kind === 'page').sort((a, b) => (b.date || 0) - (a.date || 0));
  for (const p of posts) { p.md = toMd(p.html); p.words = htmlText(p.html).split(/\s+/).filter(Boolean).length; p.imgs = images(p.html); }
  return { blogs, posts, attachments: items.filter((i) => i.kind === 'attachment'), perYear: byKey(tally(posts.filter((p) => p.date && p.kind === 'post'), (p) => String(p.date.getFullYear()))), cats: byCount(tally(posts.flatMap((p) => p.categories), (c) => c)).slice(0, 20), tags: byCount(tally(posts.flatMap((p) => p.tags), (c) => c)).slice(0, 20), statuses: byCount(tally(posts, (p) => p.status)), comments: posts.reduce((a, p) => a + p.comments.length, 0) };
}
