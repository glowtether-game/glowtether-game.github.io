// Mastodon "Request your archive" (.zip or .tar.gz): outbox.json (ActivityPub), actor.json, likes.json, bookmarks.json, media_attachments/…
import { textOf, bytesOf, expand, gunzip, untar, memFile, base, sniffType, htmlText, tally, byCount, byKey, parseDate } from '../vendor/util.js';

export async function openArchive(list) {
  const out = [];
  for (const x of list) {
    if (/\.(tar\.gz|tgz|tar)$/i.test(x.path)) { let b = await bytesOf(x.file); if (b[0] === 0x1f && b[1] === 0x8b) b = gunzip(b); for (const e of untar(b)) out.push({ path: e.path, file: memFile(e.path, e.data) }); }
    else out.push(x);
  }
  return expand(out, (p) => /(outbox|actor|likes|bookmarks)\.json$|media_attachments\//i.test(p));
}
export function readOutbox(j, media = {}) {
  const posts = []; let boosts = 0; const boosted = [];
  for (const a of j.orderedItems || []) {
    if (a.type === 'Announce') { boosts++; boosted.push({ time: parseDate(a.published), url: typeof a.object === 'string' ? a.object : a.object?.id }); continue; }
    const o = a.object; if (a.type !== 'Create' || !o || typeof o !== 'object') continue;
    const imgs = (o.attachment || []).map((m) => { const key = String(m.url || '').replace(/^.*?media_attachments\//, 'media_attachments/'); const f = media[key]; return { name: base(m.url || 'media'), alt: m.name || '', type: m.mediaType || '', file: f }; });
    posts.push({ id: o.id, time: parseDate(o.published || a.published), html: o.content || '', text: htmlText(o.content || ''), cw: o.summary || '', url: o.url || o.id, reply: !!o.inReplyTo, to: (o.to || []).some((x) => /#Public$/.test(x)) ? 'public' : (o.cc || []).some((x) => /#Public$/.test(x)) ? 'unlisted' : /followers$/.test((o.to || [])[0] || '') ? 'followers' : 'direct', tags: (o.tag || []).filter((t) => t.type === 'Hashtag').map((t) => t.name.replace(/^#/, '').toLowerCase()), images: imgs });
  }
  posts.sort((a, b) => (b.time || 0) - (a.time || 0));
  return { posts, boosts, boosted };
}
export async function parse(list) {
  const files = await openArchive(list);
  const media = {}; let outbox = null, actor = null, likes = [], bookmarks = [];
  for (const { path, file } of files) {
    const p = path.replace(/^.*?(media_attachments\/)/, '$1');
    if (/^media_attachments\//.test(p)) { media[p] = file; continue; }
    const j = JSON.parse(await textOf(file));
    if (/outbox\.json$/i.test(path)) outbox = j; else if (/actor\.json$/i.test(path)) actor = j; else if (/likes\.json$/i.test(path)) likes = j.orderedItems || []; else if (/bookmarks\.json$/i.test(path)) bookmarks = j.orderedItems || [];
  }
  if (!outbox) return null;
  const r = readOutbox(outbox, media);
  for (const p of r.posts) for (const im of p.images) if (im.file) { im.data = await bytesOf(im.file); im.type = im.type || sniffType(im.data); delete im.file; }
  const own = r.posts.filter((p) => !p.reply);
  return { ...r, actor: actor ? { name: actor.name || actor.preferredUsername, handle: actor.preferredUsername, url: actor.url, bio: htmlText(actor.summary || '') } : null, likes, bookmarks,
    replies: r.posts.length - own.length, tags: byCount(tally(r.posts.flatMap((p) => p.tags), (x) => '#' + x)).slice(0, 20), perMonth: byKey(tally(r.posts.filter((p) => p.time), (p) => p.time.toISOString().slice(0, 7))), vis: byCount(tally(r.posts, (p) => p.to)), withMedia: r.posts.filter((p) => p.images.length).length };
}
