// Snapchat "My Data" (JSON files): chat_history.json in the new layout ({ friend: [messages] }) and the old one
// ("Received/Sent Saved Chat History"), with display names from friends.json. Media files are not linked by Snapchat.
import { textOf, parseDate, expand, base, tally, byCount, byKey } from '../vendor/util.js';

export function readChats(j, names = {}) {
  const threads = new Map(); const me = { name: null };
  const add = (key, title, m) => { if (!threads.has(key)) threads.set(key, { id: key, title, messages: [] }); threads.get(key).messages.push(m); };
  const nm = (u) => names[u] || u;
  if (j && (j['Received Saved Chat History'] || j['Sent Saved Chat History'])) {
    for (const m of j['Received Saved Chat History'] || []) add(m.From, nm(m.From), { from: nm(m.From), me: false, time: parseDate(m.Created), text: m.Text ?? m.Content ?? '', kind: m['Media Type'] || '' });
    for (const m of j['Sent Saved Chat History'] || []) add(m.To, nm(m.To), { from: 'me', me: true, time: parseDate(m.Created), text: m.Text ?? m.Content ?? '', kind: m['Media Type'] || '' });
  } else if (j && typeof j === 'object') {
    for (const [key, arr] of Object.entries(j)) {
      if (!Array.isArray(arr)) continue;
      const title = arr.find((m) => m['Conversation Title'])?.['Conversation Title'] || nm(key);
      for (const m of arr) {
        const t = m['Created(microseconds)'] ? new Date(+m['Created(microseconds)'] / (m['Created(microseconds)'] > 1e14 ? 1000 : 1)) : parseDate(m.Created);
        const kind = m['Media Type'] || ''; let text = m.Content ?? m.Text ?? '';
        if (!text && kind && kind !== 'TEXT') text = `[${kind.toLowerCase().replace(/_/g, ' ')}]`;
        add(key, title, { from: m.IsSender ? 'me' : nm(m.From), me: !!m.IsSender, time: t, text, kind });
      }
    }
  }
  const list = [...threads.values()].filter((th) => th.messages.length);
  for (const th of list) th.messages.sort((a, b) => (a.time || 0) - (b.time || 0));
  return list.sort((a, b) => (b.messages.at(-1).time || 0) - (a.messages.at(-1).time || 0));
}
export function friendNames(j) {
  const out = {}; for (const k of ['Friends', 'Deleted Friends', 'Friend Requests Sent', 'Blocked Users']) for (const f of j?.[k] || []) if (f.Username && f['Display Name']) out[f.Username] = f['Display Name'];
  return out;
}
export async function parse(list) {
  const files = await expand(list, (p) => /(chat_history|friends)\.json$/i.test(p));
  let names = {}; const chats = [];
  for (const { path, file } of files) if (/friends\.json$/i.test(path)) { try { Object.assign(names, friendNames(JSON.parse(await textOf(file)))); } catch (e) {} }
  for (const { path, file } of files) if (/chat_history\.json$/i.test(path)) { try { chats.push(...readChats(JSON.parse(await textOf(file)), names)); } catch (e) {} }
  if (!chats.length) { if (list.some((x) => /chat_history\.html$/i.test(x.path))) { const e = new Error('html'); e.userMessage = 'This is the HTML version of the Snapchat download. Request your data again and turn on “Export JSON Files”.'; throw e; } return null; }
  const all = chats.flatMap((c) => c.messages);
  return { chats, total: all.length, perMonth: byKey(tally(all.filter((m) => m.time), (m) => m.time.toISOString().slice(0, 7))), top: byCount(chats.map((c) => [c.title, c.messages.length])).slice(0, 15), kinds: byCount(tally(all, (m) => m.kind || 'TEXT')) };
}
