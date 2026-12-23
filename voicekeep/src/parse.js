// Google Takeout "Voice": Calls/<name> - Text|Placed|Received|Missed|Voicemail - <time>.html (hCard/hAtom markup), Phones.vcf.
import { textOf, parseXml, all, first, text, local, expand, base, parseDate, tally, byCount, byKey } from '../vendor/util.js';

const cls = (n, c) => (n.attrs?.class || '').split(/\s+/).includes(c);
const find = (root, c) => all(root).filter((n) => cls(n, c));
/** "PT1M23S" -> seconds */
export function dur(s) { const m = String(s || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:([\d.]+)S)?/); return m ? (+m[1] || 0) * 3600 + (+m[2] || 0) * 60 + Math.round(+m[3] || 0) : 0; }
export function readPage(html, fileName) {
  const doc = parseXml(html, { html: true });
  const nameM = base(fileName).match(/^(.*?) - (Text|Placed|Received|Missed|Voicemail|Recorded)\b/i);
  const kind = nameM ? nameM[2].toLowerCase() : 'text';
  const who = (nameM && nameM[1]) || 'Group conversation';
  if (kind === 'text') {
    const msgs = find(doc, 'message').map((m) => {
      const dt = find(m, 'dt')[0]; const fn = find(m, 'fn')[0]; const tel = find(m, 'tel')[0];
      const q = all(m, 'q')[0]; const imgs = all(m, 'img').map((i) => i.attrs.src).filter(Boolean);
      const from = (text(fn).trim() || (tel?.attrs?.href || '').replace(/^tel:/, ''));
      return { from, me: from === 'Me', time: parseDate(dt?.attrs?.title), text: text(q).trim(), files: imgs.map((s) => ({ name: s })) };
    });
    const parts = find(doc, 'participants')[0];
    const title = parts ? [...new Set(find(parts, 'fn').map((x) => text(x).trim()).filter(Boolean))].join(', ') || who : who;
    return { kind, who: title, msgs };
  }
  const hc = find(doc, 'haudio')[0] || doc;
  const pub = find(hc, 'published')[0] || find(hc, 'dt')[0];
  const fn = find(hc, 'fn')[0]; const tel = find(hc, 'tel')[0];
  const d = find(hc, 'duration')[0];
  return { kind, call: { kind, who: text(fn).trim() || who, number: (tel?.attrs?.href || '').replace(/^tel:/, ''), time: parseDate(pub?.attrs?.title), seconds: dur(d?.attrs?.title), transcript: text(find(hc, 'full-text')[0]).trim() } };
}
export async function parse(list) {
  const files = await expand(list, (p) => /\/?calls\/[^/]+\.html$/i.test(p) || /voice.*\.html$/i.test(p));
  const threads = new Map(); const calls = [];
  for (const { path, file } of files) {
    if (!/ - (Text|Placed|Received|Missed|Voicemail|Recorded)\b/i.test(base(path)) && !/Group Conversation/i.test(base(path))) continue;
    const r = readPage(await textOf(file), path);
    if (r.kind === 'text') { const th = threads.get(r.who) || { id: r.who, title: r.who, messages: [] }; th.messages.push(...r.msgs); threads.set(r.who, th); }
    else calls.push(r.call);
  }
  const chats = [...threads.values()].filter((t) => t.messages.length);
  if (!chats.length && !calls.length) return null;
  for (const c of chats) c.messages.sort((a, b) => (a.time || 0) - (b.time || 0));
  chats.sort((a, b) => (b.messages.at(-1).time || 0) - (a.messages.at(-1).time || 0));
  calls.sort((a, b) => (b.time || 0) - (a.time || 0));
  const all2 = chats.flatMap((c) => c.messages);
  return { chats, calls, texts: all2.length, voicemails: calls.filter((c) => c.kind === 'voicemail'),
    kinds: byCount(tally(calls, (c) => c.kind)), talkMin: Math.round(calls.reduce((a, c) => a + (c.kind === 'voicemail' ? 0 : c.seconds), 0) / 60),
    perMonth: byKey(tally([...all2, ...calls].filter((x) => x.time), (x) => x.time.toISOString().slice(0, 7))), people: byCount(tally([...calls, ...all2.filter((m) => !m.me).map((m) => ({ who: m.from }))], (x) => x.who)).slice(0, 15) };
}
