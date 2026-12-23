// Reddit "Request your data" zip: posts.csv, comments.csv, messages.csv / messages_archive.csv, chat_history.csv,
// saved_posts.csv, saved_comments.csv, post_votes.csv, subscribed_subreddits.csv. IP address columns are never shown.
import { textOf, csvObjects, expand, base, parseDate, tally, byCount, byKey, pick } from '../vendor/util.js';

const sub = (r) => (pick(r, 'subreddit') || (String(pick(r, 'permalink') || '').match(/\/r\/([^/]+)/) || [])[1] || '').replace(/^r\//, '');
export async function parse(list) {
  const files = await expand(list, (p) => /\.csv$/i.test(p));
  const T = {};
  for (const { path, file } of files) T[base(path).toLowerCase().replace(/\.csv$/, '')] = csvObjects(await textOf(file)).rows;
  if (!T.posts && !T.comments && !T.messages && !T.messages_archive && !T.chat_history) return null;
  const posts = (T.posts || []).map((r) => ({ id: r.id, date: parseDate(r.date), sub: sub(r), title: r.title || '', body: r.body || '', url: r.url || '', link: r.permalink || '' })).sort((a, b) => (b.date || 0) - (a.date || 0));
  const comments = (T.comments || []).map((r) => ({ id: r.id, date: parseDate(r.date), sub: sub(r), body: r.body || '', link: r.permalink || '', post: r.link || '' })).sort((a, b) => (b.date || 0) - (a.date || 0));
  const saved = [...(T.saved_posts || []).map((r) => ({ kind: 'post', link: r.permalink, sub: sub(r) })), ...(T.saved_comments || []).map((r) => ({ kind: 'comment', link: r.permalink, sub: sub(r) }))];
  const votes = (T.post_votes || []).map((r) => ({ link: r.permalink, sub: sub(r), dir: r.direction }));
  const subs = (T.subscribed_subreddits || []).map((r) => r.subreddit).filter(Boolean);
  // private messages: group by thread, "me" = the account that appears in every message
  const pms = [...(T.messages || []), ...(T.messages_archive || [])].map((r) => ({ thread: r.thread_id || r.id, from: r.from, to: r.to, time: parseDate(r.date), subject: r.subject || '', text: r.body || '' }));
  const names = byCount(tally([...pms.map((m) => m.from), ...pms.map((m) => m.to)], (x) => x));
  const me = names.length && pms.every((m) => m.from === names[0][0] || m.to === names[0][0]) ? names[0][0] : null;
  const threads = new Map();
  for (const m of pms) { const k = m.thread || m.subject; const th = threads.get(k) || { id: k, title: '', messages: [] }; threads.set(k, th); th.messages.push({ from: m.from, me: m.from === me, time: m.time, text: (m.subject && !th.messages.length ? `【${m.subject}】\n` : '') + m.text }); if (!th.title) th.title = (m.from === me ? m.to : m.from) + (m.subject ? ` · ${m.subject}` : ''); }
  for (const r of T.chat_history || []) { const k = 'chat:' + (r.channel_url || r.channel_name); const th = threads.get(k) || { id: k, title: r.channel_name || r.channel_url || 'Chat', messages: [] }; threads.set(k, th); th.messages.push({ from: r.username, me: r.username === me, time: parseDate(r.created_at), text: r.message || '' }); }
  const chats = [...threads.values()].filter((t) => t.messages.length);
  for (const c of chats) c.messages.sort((a, b) => (a.time || 0) - (b.time || 0));
  chats.sort((a, b) => (b.messages.at(-1).time || 0) - (a.messages.at(-1).time || 0));
  const act = [...posts, ...comments].filter((x) => x.date);
  return { posts, comments, saved, votes, subs, chats, me,
    topSubs: byCount(tally(act, (x) => x.sub)).slice(0, 15), perMonth: byKey(tally(act, (x) => x.date.toISOString().slice(0, 7))),
    up: votes.filter((v) => v.dir === 'up').length, down: votes.filter((v) => v.dir === 'down').length };
}
export const postMd = (p) => `${p.body || (p.url ? `<${p.url}>` : '')}\n\n${p.link}\n`;
