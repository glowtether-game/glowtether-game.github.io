// Telegram Desktop export (result.json) -> conversations for the chat viewer. No DOM: tested in Node.

export function textOf(t) {
  if (typeof t === 'string') return t;
  if (!Array.isArray(t)) return '';
  return t.map((p) => typeof p === 'string' ? p : p.type === 'text_link' && p.href && p.href !== p.text ? `${p.text} (${p.href})` : p.text || '').join('');
}
const NOT_INCLUDED = /^\(File (not included|exceeds maximum size)/i;
const fileOf = (m) => { const f = m.photo || m.file; return f && !NOT_INCLUDED.test(f) ? f : null; };

function serviceText(m) {
  const who = m.actor || '';
  const a = (m.action || '').replace(/_/g, ' ');
  const extra = m.title ? ` “${m.title}”` : m.members ? ` ${m.members.join(', ')}` : m.duration_seconds ? ` ${Math.round(m.duration_seconds / 60)} min` : '';
  return `${who} ${a}${extra}`.trim();
}

/** One chat object ({name, type, messages}) -> {id, name, messages}. */
export function toConv(chat, meName) {
  const byId = new Map((chat.messages || []).map((m) => [m.id, m]));
  const messages = [];
  for (const m of chat.messages || []) {
    const ts = m.date_unixtime ? new Date(+m.date_unixtime * 1000) : m.date ? new Date(m.date) : null;
    if (m.type === 'service') { messages.push({ ts, from: '', text: serviceText(m), sys: true, files: [] }); continue; }
    let text = textOf(m.text);
    if (m.sticker_emoji && m.media_type === 'sticker') text = (text ? text + ' ' : '') + m.sticker_emoji;
    if (m.poll) text = `📊 ${m.poll.question}\n` + (m.poll.answers || []).map((a) => `• ${a.text} (${a.voters})`).join('\n');
    if (m.location_information) text = `📍 ${m.location_information.latitude}, ${m.location_information.longitude}` + (text ? '\n' + text : '');
    if (m.contact_information) text = `👤 ${[m.contact_information.first_name, m.contact_information.last_name].filter(Boolean).join(' ')} ${m.contact_information.phone_number || ''}`.trim();
    if (m.forwarded_from) text = `↪ ${m.forwarded_from}\n` + text;
    if (m.reply_to_message_id && byId.has(m.reply_to_message_id)) { const r = byId.get(m.reply_to_message_id); text = `❝ ${r.from || ''}: ${textOf(r.text).slice(0, 120)} ❞\n` + text; }
    const f = fileOf(m);
    const files = f ? [{ path: f, name: m.file_name || f.split('/').pop(), media: m.media_type || (m.photo ? 'photo' : 'file') }] : [];
    if (!f && (m.photo || m.file)) text = (text ? text + '\n' : '') + `📎 ${m.file_name || (m.photo ? 'photo' : 'file')} (not in the export)`;
    messages.push({ ts, from: m.from || m.from_id || '', text: text.trim(), sys: false, files });
  }
  return { id: String(chat.id ?? chat.name), name: chat.name || (chat.type === 'saved_messages' ? 'Saved Messages' : String(chat.id)), messages, me: meName };
}

/** data: parsed result.json (one chat or the whole account). */
export function parseTelegram(data) {
  const pi = data.personal_information || {};
  const meName = [pi.first_name, pi.last_name].filter(Boolean).join(' ');
  const chats = data.messages ? [data] : [...(data.chats?.list || []), ...(data.left_chats?.list || [])];
  return chats.map((c) => toConv(c, meName)).filter((c) => c.messages.length);
}
