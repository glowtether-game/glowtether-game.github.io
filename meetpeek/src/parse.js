// Meeting transcripts and chats: Zoom / Teams / Webex .vtt, .srt, Teams .docx, "Name 0:03" text (Otter, Teams, Meet) and Zoom chat .txt.
import { bytesOf, textOf, expand, base, parseXml, all, text as nt, hms, tally, byCount, unent } from '../vendor/util.js';
import { table, col, overview, top } from '../vendor/kit.js';
import { docxBlob } from '../vendor/docx.js';
const clock = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? h + ':' : ''}${h ? String(m).padStart(2, '0') : m}:${String(s % 60).padStart(2, '0')}`; };
const sec = (t) => hms(t.replace(',', '.'));
export function readCues(t) {
  const out = []; for (const b of t.replace(/\r/g, '').split(/\n\s*\n/)) { const ls = b.split('\n'); const i = ls.findIndex((l) => /-->/.test(l)); if (i < 0) continue; const m = ls[i].match(/([\d:.,]+)\s*-->\s*([\d:.,]+)/); if (!m) continue; let raw = ls.slice(i + 1).join('\n'); let who = ''; const v = raw.match(/<v(?:\.[^\s>]*)?\s+([^>]+)>/); if (v) who = unent(v[1]).trim(); raw = unent(raw.replace(/<[^>]+>/g, '')).trim(); const c = !who && raw.match(/^([\p{Lu}\p{Lo}][^:\n]{0,48}?):\s+([\s\S]+)$/u); if (c) { who = c[1].trim(); raw = c[2]; } if (raw) out.push({ a: sec(m[1]), b: sec(m[2]), who, text: raw.replace(/\s*\n\s*/g, ' ') }); } return out;
}
export function readNamed(t) { // "Anna Lee   0:03" followed by the words
  const out = []; let cur = null; for (const l of t.replace(/\r/g, '').split('\n')) { const m = l.match(/^\s*(\S.{0,58}?)\s{1,}\(?(\d{1,2}:\d{2}(?::\d{2})?)\)?\s*$/) ; const wide = m && /(\s{2,}|\t)\(?\d{1,2}:\d{2}(:\d{2})?\)?\s*$/.test(l); if (m && (wide ? /\p{L}/u.test(m[1]) : /^[\p{Lu}\p{Lo}][\p{L}'’.-]*(\s[\p{Lu}\p{Lo}][\p{L}'’.-]*){0,3}$/u.test(m[1]))) { cur = { a: sec(m[2]), b: 0, who: m[1].trim().replace(/[:：]$/, ''), text: '' }; out.push(cur); } else if (cur && l.trim()) cur.text += (cur.text ? ' ' : '') + l.trim(); } out.forEach((x, i) => { x.b = out[i + 1] ? Math.max(x.a, out[i + 1].a) : x.a + Math.max(2, x.text.split(/\s+/).length / 2.5); }); return out.filter((x) => x.text);
}
export function readChat(t) { const out = []; let cur = null; for (const l of t.replace(/\r/g, '').split('\n')) { const m = l.match(/^(\d{1,2}:\d{2}:\d{2})\s+(?:From\s+)?(.+?)(?:\s+to\s+(.+?))?\s*[:：](?:\s+(.*)|\s*)$/i); if (m && (/^\d{1,2}:\d{2}:\d{2}\s+From\s/i.test(l) || /\t/.test(l))) { cur = { time: m[1], who: m[2].trim(), to: (m[3] || 'Everyone').trim(), text: m[4] || '' }; out.push(cur); } else if (cur && l.trim()) cur.text += (cur.text ? '\n' : '') + l.trim(); } return out; }
/** Short pieces by the same person become one paragraph. */
export function turns(cs, gap = 8) { const out = []; for (const c of cs) { const p = out[out.length - 1]; if (p && p.who === c.who && c.a - p.b < gap && (c.who || p.text.length < 500)) { p.text += ' ' + c.text; p.b = c.b; } else out.push({ ...c }); } return out; }
export async function build(list, L) {
  const ms = [], chats = []; const exp = await expand(list, (p) => /\.(vtt|srt|txt|docx)$/i.test(p));
  for (const { path, file } of exp) {
    const n = base(path); let t;
    if (/\.docx$/i.test(path)) { const d = (await expand([{ path: n + '.zip', file }])).find((x) => /word\/document\.xml$/.test(x.path)); if (!d) continue; t = all(parseXml(await textOf(d.file)), 'p').map((p) => { let s = ''; (function f(k) { for (const c of k.kids) { if (typeof c === 'string') continue; if (/:t$/.test(c.name)) s += nt(c); else if (/:br$/.test(c.name)) s += '\n'; else if (/:tab$/.test(c.name)) s += '   '; else f(c); } })(p); return s; }).join('\n'); } else t = await textOf(file);
    if (/-->/.test(t)) { const c = readCues(t); if (c.length) ms.push({ name: n, cues: c }); continue; }
    const ch = readChat(t); if (ch.length) { chats.push(...ch.map((x) => ({ ...x, file: n }))); continue; } const c = readNamed(t); if (c.length > 1) ms.push({ name: n, cues: c });
  }
  if (!ms.length && !chats.length) return null; const NO = L('Unknown', '不明'); const talk = new Map();
  for (const m of ms) { m.turns = turns(m.cues); m.len = Math.max(...m.cues.map((c) => c.b)); for (const c of m.cues) { const k = c.who || NO; const x = talk.get(k) || { who: k, sec: 0, words: 0, turns: 0 }; x.sec += Math.max(0, c.b - c.a); x.words += c.text.split(/\s+/).filter(Boolean).length; talk.set(k, x); } for (const c of m.turns) talk.get(c.who || NO).turns++; }
  const people = [...talk.values()].sort((a, b) => b.sec - a.sec); const tot = people.reduce((a, p) => a + p.sec, 0) || 1; const md = (m) => m.turns.map((c) => `**${c.who || NO}** · ${clock(c.a)}\n\n${c.text}`).join('\n\n');
  const act = [[L('Minutes in Word (.docx)', '議事録を Word で（.docx）'), L('Speakers and times, pieces joined', '発言者と時刻つき。細切れをつなぎます'), (c) => c.save(`${(ms[0]?.name || 'Meeting').replace(/\.[^.]+$/, '')}.docx`, docxBlob(ms.flatMap((m) => [{ type: 'h1', runs: [{ text: m.name.replace(/\.[^.]+$/, '') }] }, ...m.turns.map((x) => ({ type: 'p', runs: [{ text: `${x.who || NO}  `, b: true }, { text: clock(x.a) + '\n', gray: true }, { text: x.text }] }))]), 'Meeting')), true]];
  const links = [...chats.map((c) => c.text), ...ms.flatMap((m) => m.turns.map((x) => x.text))].flatMap((s) => s.match(/https?:\/\/[^\s<>")]+/g) || []);
  return { title: ms[0]?.name || chats[0].file, ms, chats, people, sections: [
    ms.length && { kind: 'items', title: L('Transcripts', '文字起こし'), items: ms.map((m) => ({ title: m.name.replace(/\.[^.]+$/, ''), sub: `${clock(m.len)} · ${m.turns.length}`, md: md(m) })), actions: act },
    ms.length && table(L('Lines', '発言'), [ms.length > 1 && col('m', L('Meeting', '会議')), col('t', L('Time', '時刻')), col('who', L('Speaker', '発言者')), col('text', L('Text', '本文'), { wrap: true })].filter(Boolean), ms.flatMap((m) => m.turns.map((c) => ({ m: m.name, t: clock(c.a), who: c.who || NO, text: c.text })))),
    people.length && table(L('Speakers', '発言者'), [col('who', L('Speaker', '発言者')), col('min', L('Minutes', '分'), { num: true }), col('share', '%', { num: true }), col('words', L('Words', '単語数'), { num: true }), col('turns', L('Turns', '回数'), { num: true })], people.map((p) => ({ ...p, min: Math.round(p.sec / 6) / 10, share: Math.round((p.sec / tot) * 100) }))),
    chats.length && table(L('Chat', 'チャット'), [col('time', L('Time', '時刻')), col('who', L('From', '送信者')), col('to', L('To', '宛先')), col('text', L('Message', 'メッセージ'), { wrap: true })], chats),
    overview(L('Overview', 'まとめ'), [[L('Transcripts', '文字起こし'), ms.length], [L('Total time', '合計時間'), clock(ms.reduce((a, m) => a + m.len, 0))], [L('Speakers', '発言者'), people.length], [L('Chat messages', 'チャット'), chats.length], [L('Links shared', '共有されたリンク'), links.length]], [], [{ title: L('Talking time (minutes)', '話した時間（分）'), rows: people.slice(0, 15).map((p) => [p.who, Math.round(p.sec / 6) / 10]) }, { title: L('Most chat messages', 'チャットの多い人'), rows: top(chats, (c) => c.who) }, { title: L('Links', 'リンク'), rows: byCount(tally(links, (x) => x)).slice(0, 15) }]),
  ] };
}
