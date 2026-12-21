// Reads Facebook Messenger and Instagram messages from the Meta "Download your information" (JSON format):
//   …/messages/inbox/<name_id>/message_1.json, message_2.json …  { participants: [{ name }], messages: [{ sender_name, timestamp_ms, content, photos, videos, audio_files, gifs, files, sticker, share, reactions }], title }
// and the Messenger end-to-end encrypted "secure storage" download:  { participants: ["Name"], threadName, messages: [{ senderName, text, timestamp, media: [{ uri }], reactions }] }
// Meta writes text as UTF-8 bytes read as Latin-1 ("Ã©" for "é", "ð\u009f\u0098\u0082" for 😂). fixText() undoes that.

const strict = new TextDecoder('utf-8', { fatal: true });
/** Undo Meta's double encoding. Leaves strings that are already fine alone. */
export function fixText(s) {
  if (typeof s !== 'string' || !s) return s;
  let high = false;
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); if (c > 255) return s; if (c >= 128) high = true; }
  if (!high) return s;
  const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  try { return strict.decode(b); } catch (e) { return s; }
}
export function fixDeep(v) {
  if (typeof v === 'string') return fixText(v);
  if (Array.isArray(v)) return v.map(fixDeep);
  if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = fixDeep(x); return o; }
  return v;
}

export function isThread(o) { return !!(o && typeof o === 'object' && Array.isArray(o.messages) && (Array.isArray(o.participants) || o.threadName || o.title)); }
const pname = (p) => (typeof p === 'string' ? p : p?.name || '');

/** Thread folder of a message file path: ".../inbox/anna_123/message_1.json" -> ".../inbox/anna_123" */
export const threadKey = (path) => path.replace(/\/[^/]*$/, '');

/** One thread (several message_N.json merged) -> { id, name, people, messages: [{ ts, from, text, sys, files: [uri] }] } */
export function readThread(parts, id = '') {
  const objs = parts.map(fixDeep);
  const first = objs[0] || {};
  const people = [...new Set(objs.flatMap((o) => (o.participants || []).map(pname)).filter(Boolean))];
  const msgs = [];
  const seen = new Set();
  for (const o of objs) for (const m of o.messages || []) {
    const e2ee = m.senderName !== undefined || m.timestamp !== undefined && m.timestamp_ms === undefined;
    const ts = m.timestamp_ms ? new Date(m.timestamp_ms) : m.timestamp ? new Date(m.timestamp > 1e12 ? m.timestamp : m.timestamp * 1000) : null;
    const from = m.sender_name ?? m.senderName ?? '';
    let text = (e2ee ? m.text : m.content) ?? '';
    const files = [];
    for (const k of ['photos', 'videos', 'audio_files', 'gifs', 'files', 'media']) for (const x of m[k] || []) if (x && x.uri) files.push(x.uri);
    if (m.sticker && m.sticker.uri) files.push(m.sticker.uri);
    if (m.share && m.share.link && !text.includes(m.share.link)) text += (text ? '\n' : '') + m.share.link;
    if (m.call_duration !== undefined && !text) text = `📞 ${Math.round(m.call_duration / 60)} min`;
    if (m.is_unsent || m.isUnsent) text = text || '(unsent)';
    const reacts = (m.reactions || []).map((r) => `${r.reaction} ${r.actor ?? r.senderName ?? ''}`.trim());
    if (reacts.length) text += (text ? '\n' : '') + '[' + reacts.join(', ') + ']';
    const sys = m.type === 'Subscribe' || m.type === 'Unsubscribe';
    const key = (ts ? +ts : '') + '|' + from + '|' + text + '|' + files.join(',');
    if (seen.has(key)) continue; seen.add(key);
    if (!text && !files.length) continue;
    msgs.push({ ts, from: sys ? '' : from, text, sys, files });
  }
  msgs.sort((a, b) => (a.ts || 0) - (b.ts || 0));
  const name = first.title || first.threadName || people.join(', ') || id;
  return { id: id || first.thread_path || name, name, people, messages: msgs, source: /instagram/i.test(id) ? 'Instagram' : 'Messenger' };
}

/** The account owner = the person who is in (almost) every thread. */
export function ownerOf(threads) {
  const n = new Map();
  for (const t of threads) for (const p of t.people) n.set(p, (n.get(p) || 0) + 1);
  let best = '', bn = 0; for (const [p, c] of n) if (c > bn) { best = p; bn = c; }
  return threads.length >= 2 && bn >= Math.max(2, threads.length * 0.6) ? best : '';
}

/** Finds an export file for a media uri by its last path parts (the download may be unpacked anywhere). */
export function makeFinder(paths) {
  const byTail = new Map();
  const tail = (p, n) => p.split('/').slice(-n).join('/').toLowerCase();
  for (const p of paths) { for (const n of [3, 2]) { const k = n + ':' + tail(p, n); if (!byTail.has(k)) byTail.set(k, p); } }
  return (uri) => byTail.get('3:' + tail(uri, 3)) || byTail.get('2:' + tail(uri, 2)) || null;
}
