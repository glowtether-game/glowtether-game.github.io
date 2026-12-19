// Skype export (messages.json) -> conversations for the chat viewer. No DOM: tested in Node.

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export function decodeEntities(s) { return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : (ENT[e.toLowerCase()] ?? m)); }

const attr = (s, n) => { const m = s.match(new RegExp(n + '="([^"]*)"', 'i')); return m ? decodeEntities(m[1]) : ''; };

/** Turns Skype's message markup into plain text. */
export function cleanText(html) {
  let s = String(html || '');
  s = s.replace(/<quote\b[^>]*authorname="([^"]*)"[^>]*>([\s\S]*?)<\/quote>/gi, (m, who, body) => `❝ ${decodeEntities(who)}: ${cleanText(body.replace(/<legacyquote>[\s\S]*?<\/legacyquote>/gi, ''))} ❞\n`);
  s = s.replace(/<ss\b[^>]*>([\s\S]*?)<\/ss>/gi, '$1');
  s = s.replace(/<a\b[^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/gi, (m, href, txt) => { const t = txt.replace(/<[^>]+>/g, ''); return decodeEntities(t) === decodeEntities(href) ? href : `${t} (${href})`; });
  s = s.replace(/<e_m\b[^>]*\/?>(?:<\/e_m>)?/gi, '').replace(/<legacyquote>[\s\S]*?<\/legacyquote>/gi, '').replace(/<br\s*\/?>/gi, '\n');
  s = s.replace(/<at\b[^>]*>([\s\S]*?)<\/at>/gi, '@$1');
  s = s.replace(/<[^>]+>/g, '');
  return decodeEntities(s).trim();
}

const personId = (s) => String(s || '').replace(/^\d+:/, '').replace(/^live:\.?(cid\.)?/, '');

/** One Skype message -> { ts, from, text, sys, files: [{ name, objectId }] } or null (skip). */
export function toMessage(m, names) {
  const type = m.messagetype || '';
  const ts = m.originalarrivaltime ? new Date(m.originalarrivaltime) : null;
  const from = m.displayName || names.get(m.from) || personId(m.from);
  const c = String(m.content || '');
  if (/^Control\//.test(type) || type === 'Signal/Flamingo') return null;
  if (type === 'Event/Call') {
    const ended = /type="ended"/i.test(c), missed = /type="missed"/i.test(c);
    const dur = c.match(/<duration>(\d+)<\/duration>/i);
    const mins = dur ? `${Math.floor(+dur[1] / 60)}:${String(+dur[1] % 60).padStart(2, '0')}` : '';
    return { ts, from, text: missed ? `📞 Missed call` : ended ? `📞 Call ended${mins ? ' · ' + mins : ''}` : `📞 Call started`, sys: true, files: [] };
  }
  if (/^ThreadActivity\//.test(type) || type === 'SystemMessage') return { ts, from: '', text: `${from ? from + ': ' : ''}${type.replace(/^ThreadActivity\//, '')} ${cleanText(c).slice(0, 200)}`.trim(), sys: true, files: [] };
  if (/URIObject/i.test(c) || /^RichText\/(UriObject|Media_)/.test(type)) {
    const uri = attr(c, 'uri'), name = (c.match(/<OriginalName\s+v="([^"]*)"/i) || [])[1] || (c.match(/<meta\b[^>]*originalName="([^"]*)"/i) || [])[1] || attr(c, 'url_thumbnail').split('/').pop() || 'file';
    const objectId = (uri.match(/objects\/([^/?]+)/) || [])[1] || '';
    const caption = cleanText(c.replace(/<URIObject[\s\S]*?<\/URIObject>/i, ''));
    return { ts, from, text: caption, sys: false, files: [{ name: decodeEntities(name), objectId, type }] };
  }
  if (type === 'RichText/Location') return { ts, from, text: '📍 ' + (attr(c, 'address') || cleanText(c)), sys: false, files: [] };
  if (type === 'Poll' || type === 'RichText/Contacts') return { ts, from, text: cleanText(c) || type, sys: false, files: [] };
  const text = cleanText(c);
  if (!text) return null;
  return { ts, from, text, sys: false, files: [] };
}

/** data: parsed messages.json. Returns { me, convs: [{ id, name, messages }] } (messages oldest first). */
export function parseSkype(data) {
  const names = new Map();
  for (const conv of data.conversations || []) for (const m of conv.MessageList || []) if (m.displayName && m.from) names.set(m.from, m.displayName);
  const me = data.userId || '';
  const myName = names.get('8:' + me) || names.get(me) || personId(me);
  const convs = [];
  for (const conv of data.conversations || []) {
    const msgs = (conv.MessageList || []).map((m) => toMessage(m, names)).filter(Boolean).sort((a, b) => (a.ts || 0) - (b.ts || 0));
    let name = conv.displayName || '';
    if (!name) { const others = [...new Set(msgs.filter((x) => !x.sys).map((x) => x.from))].filter((x) => x && x !== myName); name = others.join(', ') || personId(conv.id); }
    convs.push({ id: conv.id, name: decodeEntities(name), messages: msgs, me: myName });
  }
  return { me, convs };
}
