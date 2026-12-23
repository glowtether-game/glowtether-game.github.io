// GroupMe "Export Data" zip: <conversation id>/conversation.json + message.json (newest first), plus a root conversations.json.
import { textOf, expand, base, tally, byCount, byKey } from '../vendor/util.js';

export function readConv(conv, msgs, meId) {
  const messages = (msgs || []).filter((m) => !m.system || m.text).map((m) => ({
    from: m.name || (m.system ? 'GroupMe' : ''), me: !!meId && String(m.user_id || m.sender_id) === String(meId), time: new Date((m.created_at || 0) * 1000),
    text: m.text || '', likes: (m.favorited_by || []).length,
    files: (m.attachments || []).filter((a) => a.url || a.type === 'location').map((a) => ({ name: a.type === 'location' ? `📍 ${a.name || ''} ${a.lat},${a.lng}` : base(a.url.split('?')[0]) + (a.type ? ` (${a.type})` : ''), url: a.url })),
  })).sort((a, b) => a.time - b.time);
  return { id: String(conv?.id || conv?.group_id || ''), title: conv?.name || conv?.other_user?.name || 'GroupMe', messages, members: (conv?.members || []).map((x) => x.nickname || x.name) };
}
export async function parse(list) {
  const files = await expand(list, (p) => /(conversation|message|conversations)\.json$/i.test(p));
  const dirs = new Map(); let meId = null;
  for (const { path, file } of files) {
    const dir = path.split('/').slice(0, -1).join('/'); const g = dirs.get(dir) || {}; dirs.set(dir, g);
    const j = JSON.parse(await textOf(file));
    if (/message\.json$/i.test(path)) g.msgs = Array.isArray(j) ? j : j.messages || [];
    else if (/conversation\.json$/i.test(path)) g.conv = j;
  }
  // The person who exported is in every conversation; the creator of direct messages is not always them, so take the user id present in every conversation.
  const sets = [...dirs.values()].filter((g) => g.msgs?.length).map((g) => new Set(g.msgs.map((m) => String(m.user_id || m.sender_id))));
  if (sets.length > 1) { const common = [...sets[0]].filter((id) => sets.every((s) => s.has(id)) && id !== 'system' && id !== 'undefined'); if (common.length === 1) meId = common[0]; }
  const chats = [...dirs.values()].filter((g) => g.msgs?.length).map((g) => readConv(g.conv, g.msgs, meId));
  if (!chats.length) return null;
  chats.sort((a, b) => b.messages.at(-1).time - a.messages.at(-1).time);
  const all = chats.flatMap((c) => c.messages.map((m) => ({ ...m, chat: c.title })));
  return { chats, all, meFound: !!meId, perMonth: byKey(tally(all, (m) => m.time.toISOString().slice(0, 7))), people: byCount(tally(all.filter((m) => m.from !== 'GroupMe'), (m) => m.from)).slice(0, 15), liked: [...all].sort((a, b) => b.likes - a.likes).filter((m) => m.likes).slice(0, 50), photos: all.flatMap((m) => m.files.filter((f) => f.url).map((f) => ({ chat: m.chat, from: m.from, time: m.time, url: f.url }))) };
}
