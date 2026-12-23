// KakaoTalk "Export chats" text files: the PC layout ("--- 2024년 1월 1일 월요일 ---" + "[이름] [오후 3:15] 메시지")
// and the phone layout ("2024년 1월 1일 오후 3:15, 이름 : 메시지" / "January 1, 2024 at 3:15 PM, Name : message" / "2024/01/01 15:15, Name : message").
import { textOf, expand, base, tally, byCount, byKey, decodeText, bytesOf } from '../vendor/util.js';

const MON = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12, jan: 1, feb: 2, mar: 3, apr: 4, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const hour = (h, ap) => { h = +h; if (/오후|pm|午後/i.test(ap || '') && h < 12) h += 12; if (/오전|am|午前/i.test(ap || '') && h === 12) h = 0; return h; };
/** a date header or line prefix -> [y, m, d] */
export function dayOf(s) {
  let m = s.match(/(\d{4})\s*(?:년|年|[./-])\s*(\d{1,2})\s*(?:월|月|[./-])\s*(\d{1,2})/); if (m) return [+m[1], +m[2], +m[3]];
  m = s.match(/([A-Za-z]{3,9})\.? (\d{1,2}), (\d{4})/); if (m && MON[m[1].toLowerCase()]) return [+m[3], MON[m[1].toLowerCase()], +m[2]];
  m = s.match(/(\d{1,2}) ([A-Za-z]{3,9}) (\d{4})/); if (m && MON[m[2].toLowerCase()]) return [+m[3], MON[m[2].toLowerCase()], +m[1]];
  return null;
}
export function readTalk(txt, fileName = '') {
  const lines = txt.replace(/^\ufeff/, '').split(/\r?\n/);
  let title = (lines[0] || '').replace(/\s*(님과 카카오톡 대화|さんとのカカオトーク|KakaoTalk Chats with|Talk with)\s*/g, ' ').replace(/^\s*(Chat|Talk)s? with\s*/i, '').trim();
  const other = /님과 카카오톡 대화|Chats? with|さんとの/.test(lines[0] || '') ? title : null;
  const msgs = []; let day = null; let last = null;
  const PC_DAY = /^-{5,}\s*(.+?)\s*-{5,}$/;
  const PC_MSG = /^\[(.+?)\] \[(오전|오후|午前|午後|AM|PM)?\s*(\d{1,2}):(\d{2})\s*(AM|PM)?\] ([\s\S]*)$/i;
  const PH_MSG = /^(.+?\d{4}.*?|\d{4}[./-]\d{1,2}[./-]\d{1,2}.*?)\s*(?:at\s*)?(오전|오후|午前|午後)?\s*(\d{1,2}):(\d{2})\s*(AM|PM)?\s*,\s*(.+?) : ([\s\S]*)$/i;
  for (const line of lines.slice(1)) {
    let m;
    if ((m = line.match(PC_DAY)) && dayOf(m[1])) { day = dayOf(m[1]); last = null; continue; }
    if (day && (m = line.match(PC_MSG))) { last = { from: m[1], time: new Date(day[0], day[1] - 1, day[2], hour(m[3], m[2] || m[5]), +m[4]), text: m[6] }; msgs.push(last); continue; }
    if ((m = line.match(PH_MSG)) && dayOf(m[1])) { const d = dayOf(m[1]); last = { from: m[6], time: new Date(d[0], d[1] - 1, d[2], hour(m[3], m[2] || m[5]), +m[4]), text: m[7] }; msgs.push(last); continue; }
    if (/^(\d{4}년 \d{1,2}월 \d{1,2}일 (오전|오후) \d{1,2}:\d{2}|저장한 날짜|Date Saved|保存日)/.test(line) && !line.includes(' : ')) { const d = dayOf(line); if (d && !/저장한 날짜|Date Saved|保存日/.test(line)) { day = d; last = null; } continue; }
    if (last && line !== '') last.text += '\n' + line; else if (last && line === '') last.text += '\n';
  }
  for (const m of msgs) { m.text = m.text.replace(/\n+$/, ''); m.me = !!other && m.from !== other; const k = m.text.trim(); if (/^(사진|Photo|写真)( \d+장)?$|^(동영상|Video|動画)$|^(이모티콘|Emoticons?|絵文字)$|^(파일|File): /.test(k)) m.kind = k.split(/[ :]/)[0]; }
  title = title.replace(/\.txt$/i, ''); if (!title) title = base(fileName).replace(/\.txt$/i, '');
  return { id: fileName || title, title, messages: msgs, meKnown: !!other };
}
export async function parse(list) {
  const files = await expand(list, (p) => /\.txt$/i.test(p));
  const chats = [];
  for (const { path, file } of files) { const r = readTalk(decodeText(await bytesOf(file)), path); if (r.messages.length) chats.push(r); }
  if (!chats.length) return null;
  const all = chats.flatMap((c) => c.messages);
  return { chats, total: all.length, perMonth: byKey(tally(all, (m) => `${m.time.getFullYear()}-${String(m.time.getMonth() + 1).padStart(2, '0')}`)), people: byCount(tally(all, (m) => m.from)).slice(0, 15), hours: Array.from({ length: 24 }, (_, h) => [String(h), all.filter((m) => m.time.getHours() === h).length]), kinds: byCount(tally(all.filter((m) => m.kind), (m) => m.kind)) };
}
