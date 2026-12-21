// X (Twitter) archive -> posts, likes and direct messages. No DOM: tested in Node.
// The archive's data/*.js files look like:  window.YTD.tweets.part0 = [ { "tweet": { ... } }, ... ]
// Files used: data/account.js, data/tweets.js (older: tweet.js, also tweets-part1.js …), data/like.js,
// data/direct-messages.js, data/direct-messages-group.js. Media: data/tweets_media/<tweetId>-<name>,
// data/direct_messages_media/<messageId>-<name>.

/** The JSON array inside a "window.YTD.x.partN = [...]" file. */
export function ytd(text) {
  const s = String(text).replace(/^\ufeff/, '');
  const i = s.indexOf('=');
  const body = /^\s*window\.YTD\./.test(s) && i > 0 ? s.slice(i + 1) : s;
  const v = JSON.parse(body.trim().replace(/;\s*$/, ''));
  return Array.isArray(v) ? v : [];
}

/** Which data file is this? -> 'account' | 'tweets' | 'like' | 'dm' | 'dmgroup' | null */
export function kindOf(path) {
  const n = path.split('/').pop().toLowerCase();
  if (/^account\.js$/.test(n)) return 'account';
  if (/^(tweets?|tweet)(-part\d+)?\.js$/.test(n)) return 'tweets';
  if (/^like(-part\d+)?\.js$/.test(n)) return 'like';
  if (/^direct-messages(-part\d+)?\.js$/.test(n)) return 'dm';
  if (/^direct-messages-group(-part\d+)?\.js$/.test(n)) return 'dmgroup';
  return null;
}

const MON = { Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5, Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11 };
/** "Wed Mar 13 10:22:01 +0000 2024" -> Date */
export function xTime(s) {
  const m = String(s || '').match(/^\w{3} (\w{3}) (\d\d) (\d\d):(\d\d):(\d\d) ([+-])(\d\d)(\d\d) (\d{4})$/);
  if (!m) { const d = new Date(s); return isNaN(d) ? null : d; }
  const off = (m[6] === '-' ? -1 : 1) * (+m[7] * 60 + +m[8]);
  return new Date(Date.UTC(+m[9], MON[m[1]], +m[2], +m[3], +m[4], +m[5]) - off * 60000);
}

const unHtml = (s) => String(s || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/** One tweet object -> post */
export function readTweet(tw, myId) {
  const t = tw.tweet || tw;
  let text = unHtml(t.full_text ?? t.text ?? '');
  const ents = t.entities || {};
  for (const u of ents.urls || []) if (u.url && u.expanded_url) text = text.split(u.url).join(u.expanded_url);
  const media = (t.extended_entities?.media || ents.media || []).map((m) => ({ type: m.type || 'photo', url: m.media_url_https || m.media_url || '', tco: m.url || '', name: (m.media_url_https || m.media_url || '').split('/').pop() }));
  for (const m of media) if (m.tco) text = text.split(m.tco).join('').trim();
  const replyTo = t.in_reply_to_status_id_str || t.in_reply_to_status_id || '';
  const rt = /^RT @[\w]+:/.test(text);
  const kind = rt ? 'repost' : replyTo ? (String(t.in_reply_to_user_id_str || t.in_reply_to_user_id || '') === String(myId) ? 'thread' : 'reply') : 'post';
  return { id: String(t.id_str || t.id), ts: xTime(t.created_at), text, kind, replyTo: String(replyTo || ''), replyName: t.in_reply_to_screen_name || '', likes: +t.favorite_count || 0, reposts: +t.retweet_count || 0, media, lang: t.lang || '' };
}

/** files: Map(path -> text) of data/*.js. Returns { account, posts, likes, dms } */
export function parseArchive(files) {
  let account = null; const posts = new Map(), likes = [], dms = [];
  const jobs = [...files].map(([p, txt]) => [kindOf(p), txt]).filter(([k]) => k);
  for (const [k, txt] of jobs) if (k === 'account') { try { const a = ytd(txt)[0]; account = a ? a.account || a : null; } catch (e) {} }
  const myId = account ? String(account.accountId || '') : '';
  for (const [k, txt] of jobs) {
    let arr; try { arr = ytd(txt); } catch (e) { continue; }
    if (k === 'tweets') for (const x of arr) { const p = readTweet(x, myId); if (p.id && p.ts) posts.set(p.id, p); }
    else if (k === 'like') for (const x of arr) { const l = x.like || x; likes.push({ id: String(l.tweetId || ''), text: unHtml(l.fullText || ''), url: l.expandedUrl || '' }); }
    else if (k === 'dm' || k === 'dmgroup') for (const x of arr) {
      const c = x.dmConversation || x; const msgs = [];
      for (const e of c.messages || []) {
        const m = e.messageCreate; if (!m) continue;
        msgs.push({ id: String(m.id), ts: new Date(m.createdAt), from: String(m.senderId || ''), to: String(m.recipientId || ''), text: unHtml(m.text || ''), media: (m.mediaUrls || []).map((u) => u.split('/').pop().split('?')[0]) });
      }
      msgs.sort((a, b) => a.ts - b.ts);
      if (msgs.length) dms.push({ id: String(c.conversationId || ''), group: k === 'dmgroup', name: c.name || '', messages: msgs });
    }
  }
  const list = [...posts.values()].sort((a, b) => b.ts - a.ts);
  return { account, posts: list, likes, dms };
}

/** Threads: chains of your own replies to yourself, oldest first. Returns [[post, post, …]] with 2+ posts. */
export function threads(posts) {
  const byId = new Map(posts.map((p) => [p.id, p]));
  const childOf = new Map();
  for (const p of posts) if (p.kind === 'thread' && byId.has(p.replyTo)) childOf.set(p.replyTo, p);
  const out = [];
  for (const p of posts) {
    if (p.kind === 'thread' && byId.has(p.replyTo)) continue; // not a start
    if (!childOf.has(p.id)) continue;
    const chain = [p]; let c = p; const seen = new Set([p.id]);
    while (childOf.has(c.id) && !seen.has(childOf.get(c.id).id)) { c = childOf.get(c.id); seen.add(c.id); chain.push(c); }
    out.push(chain);
  }
  return out.sort((a, b) => b[0].ts - a[0].ts);
}

/** Search and filter posts. f: { q, kinds: Set, year, media } */
export function filterPosts(posts, f = {}) {
  const q = (f.q || '').trim().toLowerCase();
  return posts.filter((p) => (!f.kinds || f.kinds.has(p.kind)) && (!f.year || String(p.ts.getFullYear()) === String(f.year)) && (!f.media || p.media.length) && (!q || p.text.toLowerCase().includes(q)));
}

/** Group media file paths by the id before the first "-": data/tweets_media/<tweetId>-<name> */
export function mediaIndex(paths, folder) {
  const by = new Map();
  for (const p of paths) { const m = p.match(new RegExp(`(?:^|/)${folder}/(\\d+)-([^/]+)$`)); if (!m) continue; if (!by.has(m[1])) by.set(m[1], []); by.get(m[1]).push(p); }
  return by;
}
/** The archive file of one media item of a post: same name, else (videos) the first file of another type left. */
export function mediaFor(by, ownerId, item, used = new Set()) {
  const list = by.get(ownerId) || [];
  const exact = list.find((p) => p.endsWith('-' + item.name));
  if (exact) return exact;
  if (item.type !== 'photo') return list.find((p) => /\.(mp4|mov|m4v|gif)$/i.test(p) && !used.has(p)) || null;
  return null;
}

const pad = (n) => String(n).padStart(2, '0');
export const stamp = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** CSV rows of posts */
export function postRows(posts, handle = '') {
  return [['date', 'time', 'kind', 'text', 'likes', 'reposts', 'reply to', 'media', 'link'], ...posts.map((p) => [stamp(p.ts).slice(0, 10), stamp(p.ts).slice(11), p.kind, p.text, p.likes, p.reposts, p.replyName, p.media.map((m) => m.name).join(' '), `https://x.com/${handle || 'i'}/status/${p.id}`])];
}

/** Markdown for one year (or all) of posts. */
export function postsMarkdown(posts, title, mediaRel = () => null) {
  const out = [`# ${title}`, ''];
  let day = '';
  for (const p of [...posts].sort((a, b) => a.ts - b.ts)) {
    const d = stamp(p.ts).slice(0, 10);
    if (d !== day) { out.push(`## ${d}`, ''); day = d; }
    out.push(`**${stamp(p.ts).slice(11)}**${p.kind === 'reply' ? ` · reply to @${p.replyName}` : p.kind === 'repost' ? ' · repost' : ''}`, '', p.text.replace(/\n/g, '  \n'), '');
    for (const m of p.media) { const r = mediaRel(p, m); if (r) out.push(m.type === 'photo' ? `![](${encodeURI(r)})` : `[${m.name}](${encodeURI(r)})`, ''); }
  }
  return out.join('\n');
}
