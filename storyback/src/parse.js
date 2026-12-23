// Medium export (.zip with posts/*.html, claps, bookmarks, …): stories as clean pages and Markdown.
import { textOf, expand, base, parseXml, all, first, text as nt, toHtml, parseDate, ymd } from '../vendor/util.js';
import { overview, table, col, htmlMd, safeHtml, months, front, top, host } from '../vendor/kit.js';
export async function build(list, L) {
  const posts = [], other = [];
  for (const { path, file } of await expand(list, (p) => /\.html?$/i.test(p))) {
    const n = base(path), t = await textOf(file), doc = parseXml(t, { html: true });
    const body = all(doc, 'section').find((s) => s.attrs['data-field'] === 'body');
    if (!body) { const dir = path.split('/').slice(-2)[0]; if (/^(claps|bookmarks|highlights|lists|interests|following|pubs-following|users-following|topics-following)$/i.test(dir) || /readme/i.test(n)) for (const li of all(doc, 'li')) { const a = first(li, 'a'); if (a) other.push({ kind: dir, title: nt(a).trim(), url: a.attrs.href || '', host: host(a.attrs.href || ''), note: nt(li).replace(nt(a), '').replace(/^[\s\W]+/, '').trim() }); } continue; }
    const h1 = first(doc, 'h1') || first(doc, 'title'); const sub = all(doc, 'section').find((s) => s.attrs['data-field'] === 'subtitle'); const foot = first(doc, 'footer'); const time = foot && first(foot, 'time'); const can = all(foot || doc, 'a').find((a) => /p-canonical/.test(a.attrs.class || ''));
    const draft = /^draft_/i.test(n); const title = (h1 ? nt(h1) : n).trim(); const date = parseDate(time?.attrs.datetime) || parseDate((n.match(/^\d{4}-\d\d-\d\d/) || [])[0]);
    // the body starts with the title again: leave it out
    const drop = (nd) => { for (let i = 0; i < nd.kids.length; i++) { const k = nd.kids[i]; if (typeof k === 'string') continue; if (/^h[1-4]$/.test(k.name) && nt(k).trim() === title) { nd.kids.splice(i, 1); return true; } if (k.name === 'hr' || (k.name === 'div' && /section-divider/.test(k.attrs.class || ''))) { nd.kids.splice(i--, 1); continue; } if (drop(k)) return true; if (nt(k).trim()) return true; } return false; }; drop(body);
    const pics = all(body, 'img').map((i) => i.attrs.src).filter(Boolean); const md = htmlMd(body); const words = md.replace(/!?\[[^\]]*\]\([^)]*\)/g, ' ').split(/\s+/).filter(Boolean).length;
    const reply = !draft && words < 120 && !all(body, 'h3').length && !pics.length && title.length > 0 && md.startsWith(title.replace(/…$/, '').slice(0, 30));
    posts.push({ title, date, draft, reply, words, pics, url: can?.attrs.href || '', subtitle: sub ? nt(sub).trim() : '', slug: n.replace(/\.html?$/i, '').replace(/^(draft_|\d{4}-\d\d-\d\d_)/, '').replace(/-+[0-9a-f]{10,12}$/, ''), file: n.replace(/\.html?$/i, ''), folder: draft ? 'drafts' : reply ? 'responses' : 'stories', html: safeHtml(body.kids.map(toHtml).join('')), md, sub: [ymd(date), draft ? L('Draft', '下書き') : reply ? L('Response', '返信') : '', `${words} ${L('words', '語')}`].filter(Boolean).join(' · ') });
  }
  if (!posts.length) return null; posts.sort((a, b) => (b.date || 0) - (a.date || 0)); const st = posts.filter((p) => !p.draft && !p.reply);
  const files = () => posts.map((p) => [`${p.folder}/${ymd(p.date)}-${p.slug || 'story'}.md`.replace('/-', '/'), front({ title: p.title, date: p.date?.toISOString(), description: p.subtitle, draft: p.draft, canonical_url: p.url }) + p.md + '\n']);
  const act = [[L('Markdown for Hugo, Astro, Jekyll, Ghost … (.zip)', 'Hugo・Astro・Jekyll・Ghost など用の Markdown（.zip）'), L('With front matter: title, date, original address', 'タイトル・日付・元のアドレスつき'), (c) => c.zipSave('Medium stories.zip', files()), true], posts.some((p) => p.pics.length) && [L('List of picture addresses (.txt)', '画像のアドレスの一覧（.txt）'), L('The export holds links to pictures, not the pictures', '書き出しには画像そのものは入っていません'), (c) => c.save('picture addresses.txt', posts.flatMap((p) => p.pics).join('\r\n')), true]].filter(Boolean);
  return { title: `${posts.length} ${L('stories', '件')}`, posts, files, sections: [
    { kind: 'items', title: L('Stories', '記事'), items: posts, actions: act, listCols: [[L('Title', 'タイトル'), (p) => p.title], [L('Date', '日付'), (p) => ymd(p.date)], [L('Words', '単語数'), (p) => p.words], ['URL', (p) => p.url]] },
    other.length && table(L('Claps, bookmarks and lists', '拍手・ブックマーク・リスト'), [col('kind', L('Kind', '種類')), col('title', L('Title', 'タイトル')), col('host', L('Site', 'サイト')), col('url', 'URL'), col('note', L('Note', 'メモ'))], other),
    overview(L('Overview', 'まとめ'), [[L('Stories', '記事'), st.length], [L('Drafts', '下書き'), posts.filter((p) => p.draft).length], [L('Responses', '返信'), posts.filter((p) => p.reply).length], [L('Words written', '書いた単語数'), posts.reduce((a, p) => a + p.words, 0)]], [{ title: L('Stories by month', '月ごとの記事'), data: months(st, (p) => p.date) }], [{ title: L('Longest stories (words)', '長い記事（単語数）'), rows: top(st, (p) => p.title, (p) => p.words) }]),
  ] };
}
