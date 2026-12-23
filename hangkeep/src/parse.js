// Google Takeout "Google Chat" (Groups/<space or DM>/messages.json + group_info.json + attachments) and the old "Hangouts" (Hangouts.json).
import { textOf, bytesOf, parseDate, expand, base, sniffType, tally, byCount, byKey } from '../vendor/util.js';

const MON = { january: 0, february: 1, march: 2, april: 3, may: 4, june: 5, july: 6, august: 7, september: 8, october: 9, november: 10, december: 11 };
/** "Monday, January 1, 2024 at 10:00:00 AM UTC" (Google Chat) */
export function chatDate(s) {
  const m = String(s || '').match(/([A-Za-z]+) (\d{1,2}), (\d{4}),? (?:at )?(\d{1,2}):(\d{2}):(\d{2})\s*([AP]M)?\s*(UTC|GMT)?/i);
  if (m && MON[m[1].toLowerCase()] != null) { let h = +m[4]; if (m[7]) { if (/p/i.test(m[7]) && h < 12) h += 12; if (/a/i.test(m[7]) && h === 12) h = 0; } return new Date(Date.UTC(+m[3], MON[m[1].toLowerCase()], +m[2], h, +m[5], +m[6])); }
  return parseDate(String(s).replace(/\s*(UTC|GMT)$/, 'Z'));
}
export function readHangouts(j) {
  const out = [];
  for (const c of j.conversations || []) {
    const conv = c.conversation?.conversation || c.conversation_state?.conversation || {};
    const people = {}; for (const p of conv.participant_data || []) people[p.id?.gaia_id] = p.fallback_name || p.id?.gaia_id;
    const selfId = conv.self_conversation_state?.self_read_state?.participant_id?.gaia_id;
    const msgs = [];
    for (const e of c.events || c.conversation_state?.event || []) {
      const mc = e.chat_message?.message_content; if (!mc) continue;
      const text = (mc.segment || []).map((s) => (s.type === 'LINE_BREAK' ? '\n' : s.text || '')).join('');
      const files = (mc.attachment || []).map((a) => ({ name: a.embed_item?.plus_photo?.url ? base(a.embed_item.plus_photo.url.split('?')[0]) : 'attachment' }));
      const sid = e.sender_id?.gaia_id; msgs.push({ from: people[sid] || sid || '', me: !!selfId && sid === selfId, time: new Date(+e.timestamp / 1000), text, files });
    }
    if (!msgs.length) continue;
    msgs.sort((a, b) => a.time - b.time);
    const others = Object.entries(people).filter(([id]) => id !== selfId).map(([, n]) => n);
    out.push({ id: conv.id?.id || String(out.length), title: conv.name || others.join(', ') || 'Hangout', messages: msgs });
  }
  return out;
}
export async function parse(list) {
  const files = await expand(list, (p) => /(messages|group_info|user_info)\.json$|hangouts\.json$/i.test(p) || /google chat\/groups\/.+\/[^/]+\.(jpe?g|png|gif|webp|pdf)$/i.test(p));
  const groups = new Map(); let meEmail = null; let chats = [];
  const dirOf = (p) => p.split('/').slice(0, -1).join('/');
  for (const { path, file } of files) {
    if (/user_info\.json$/i.test(path)) { try { meEmail = JSON.parse(await textOf(file)).user?.email || meEmail; } catch (e) {} continue; }
    if (/hangouts\.json$/i.test(path)) { try { chats.push(...readHangouts(JSON.parse(await textOf(file)))); } catch (e) {} continue; }
    const g = groups.get(dirOf(path)) || { dir: dirOf(path), files: {} }; groups.set(dirOf(path), g);
    if (/messages\.json$/i.test(path)) g.messages = JSON.parse(await textOf(file)).messages || [];
    else if (/group_info\.json$/i.test(path)) g.info = JSON.parse(await textOf(file));
    else g.files[base(path)] = file;
  }
  for (const g of groups.values()) {
    if (!g.messages?.length) continue;
    const msgs = [];
    for (const m of g.messages) {
      const fl = [];
      for (const a of m.attached_files || []) { const f = g.files[a.export_name] || g.files[a.original_name]; const data = f ? await bytesOf(f) : null; fl.push({ name: a.original_name || a.export_name, data, type: data ? sniffType(data) : '' }); }
      msgs.push({ from: m.creator?.name || m.creator?.email || '', me: !!meEmail && m.creator?.email === meEmail, time: chatDate(m.created_date), text: m.text || (m.deleted_date ? '[deleted]' : ''), files: fl });
    }
    msgs.sort((a, b) => (a.time || 0) - (b.time || 0));
    const members = (g.info?.members || []).filter((x) => x.email !== meEmail).map((x) => x.name || x.email);
    chats.push({ id: g.dir, title: g.info?.name || members.join(', ') || base(g.dir), messages: msgs, sub: members.join(', ') });
  }
  if (!chats.length) return null;
  chats.sort((a, b) => (b.messages.at(-1).time || 0) - (a.messages.at(-1).time || 0));
  const all = chats.flatMap((c) => c.messages);
  return { chats, total: all.length, perMonth: byKey(tally(all.filter((m) => m.time && !isNaN(m.time)), (m) => m.time.toISOString().slice(0, 7))), people: byCount(tally(all.filter((m) => !m.me), (m) => m.from)).slice(0, 15), files: all.reduce((a, m) => a + (m.files?.length || 0), 0) };
}
