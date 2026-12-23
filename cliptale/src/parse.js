// Kindle "My Clippings.txt" -> books with highlights and notes. Entries are separated by "==========".
// Second line of each entry: "- Your Highlight on page 12 | Location 123-125 | Added on Monday, 1 January 2024 10:00:00"
// (also German, French, Spanish, Portuguese, Japanese and older Kindles).
import { textOf, parseDate, ymd, tally, byCount } from '../vendor/util.js';

const KIND = [
  [/highlight|markierung|surlignement|subrayado|destaque|evidenziazione|ハイライト|标注|하이라이트/i, 'highlight'],
  [/note|notiz|nota|メモ|笔记|메모/i, 'note'],
  [/bookmark|lesezeichen|signet|marcador|ブックマーク|书签|북마크/i, 'bookmark'],
];
const MONTHS = { january: 1, february: 2, march: 3, april: 4, may: 5, june: 6, july: 7, august: 8, september: 9, october: 10, november: 11, december: 12, januar: 1, februar: 2, märz: 3, mai: 5, juni: 6, juli: 7, oktober: 10, dezember: 12, janvier: 1, février: 2, mars: 3, avril: 4, juin: 6, juillet: 7, août: 8, septembre: 9, octobre: 10, novembre: 11, décembre: 12, enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12, janeiro: 1, fevereiro: 2, março: 3, maio: 5, junho: 6, julho: 7, setembro: 9, outubro: 10, dezembro: 12 };

export function clipDate(s) {
  if (!s) return null;
  let m = s.match(/(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日.*?(\d{1,2}):(\d{2}):?(\d{2})?/);
  if (m) return new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0));
  m = s.match(/(\d{1,2})\.?\s+(?:de\s+)?([a-zà-ü]+)\.?\s+(?:de\s+)?(\d{4})[^\d]*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]M)?/i); // 1 January 2024 10:00
  if (m && MONTHS[m[2].toLowerCase()]) return mk(+m[3], MONTHS[m[2].toLowerCase()], +m[1], +m[4], +m[5], +(m[6] || 0), m[7]);
  m = s.match(/([a-zà-ü]+)\.?\s+(\d{1,2}),?\s+(\d{4})[^\d]*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]M)?/i); // January 1, 2024 10:00:00 AM
  if (m && MONTHS[m[1].toLowerCase()]) return mk(+m[3], MONTHS[m[1].toLowerCase()], +m[2], +m[4], +m[5], +(m[6] || 0), m[7]);
  return parseDate(s.replace(/^[^,]*,\s*/, ''));
}
const mk = (y, mo, d, h, mi, s, ap) => { if (ap) { if (/p/i.test(ap) && h < 12) h += 12; if (/a/i.test(ap) && h === 12) h = 0; } return new Date(y, mo - 1, d, h, mi, s); };

export function parseClippings(text) {
  const out = [];
  for (const raw of text.replace(/^\ufeff/, '').split(/\r?\n?==========\r?\n?/)) {
    const lines = raw.replace(/^\ufeff/, '').split(/\r?\n/);
    while (lines.length && !lines[0].trim()) lines.shift();
    if (lines.length < 2) continue;
    const head = lines[0].trim(); const info = lines[1].trim();
    if (!/^-/.test(info) && !/[|｜]/.test(info)) continue;
    let title = head, author = '';
    const am = head.match(/^(.*)\(([^()]*)\)\s*$/); if (am) { title = am[1].trim(); author = am[2].trim(); }
    const kind = (KIND.find(([r]) => r.test(info.split('|')[0])) || [null, 'highlight'])[1];
    const page = (info.match(/(?:page|seite|página|pagina|ページ|页|페이지)\s*([\divxlc-]+)|([\divxlc-]+)\s*ページ/i) || []).slice(1).find(Boolean) || '';
    const loc = (info.match(/(?:location|loc\.|position|posición|posição|emplacement|位置No\.|位置|위치)\s*([\d-]+)/i) || [])[1] || '';
    const when = info.split(/[|｜]/).pop();
    const body = lines.slice(2).join('\n').trim();
    out.push({ title: title.replace(/^\ufeff/, ''), author, kind, page, loc, date: clipDate(when), text: body });
  }
  return out;
}

/** Removes highlights that are fully inside a later, longer highlight of the same book (Kindle keeps both when you widen one). */
export function dedupe(clips) {
  const keep = [];
  for (const c of clips) {
    if (c.kind === 'highlight') {
      const i = keep.findIndex((k) => k.kind === 'highlight' && k.title === c.title && (k.text.includes(c.text) || c.text.includes(k.text)));
      if (i >= 0) { if (c.text.length > keep[i].text.length) keep[i] = c; continue; }
    }
    keep.push(c);
  }
  return keep;
}
const locStart = (c) => parseInt(String(c.loc || c.page).split('-')[0], 10) || 0;

export function books(clips) {
  const m = new Map();
  for (const c of clips) { if (c.kind === 'bookmark') continue; const k = c.title + '\u0000' + c.author; if (!m.has(k)) m.set(k, { title: c.title, author: c.author, clips: [] }); m.get(k).clips.push(c); }
  const list = [...m.values()];
  for (const b of list) { b.clips.sort((a, c) => locStart(a) - locStart(c)); b.last = b.clips.reduce((a, c) => (c.date && (!a || c.date > a) ? c.date : a), null); }
  return list.sort((a, b) => (b.last || 0) - (a.last || 0));
}

export function bookMarkdown(b, { withMeta = true, head = true } = {}) {
  const out = head ? [`# ${b.title}`, b.author ? `*${b.author}*` : '', ''] : [];
  for (const c of b.clips) {
    if (c.kind === 'note') out.push(`> **Note:** ${c.text.replace(/\n/g, '\n> ')}`);
    else out.push(`> ${c.text.replace(/\n/g, '\n> ')}`);
    if (withMeta) out.push(`\n*${[c.page && 'p. ' + c.page, c.loc && 'loc. ' + c.loc, c.date && ymd(c.date)].filter(Boolean).join(' · ')}*`);
    out.push('');
  }
  return out.join('\n');
}

export async function parse(list) {
  const clips = [];
  for (const { file, path } of list) if (/\.txt$/i.test(path)) clips.push(...parseClippings(await textOf(file)));
  if (!clips.length) return null;
  const raw = clips.length; const clean = dedupe(clips); const bs = books(clean);
  return { raw, clips: clean, books: bs, years: tally(clean.filter((c) => c.date), (c) => String(c.date.getFullYear())) };
}
