// WhatsApp "Export chat" text parser (Android and iPhone, many languages and date styles). No DOM: tested in Node.

const CLEAN = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
// [date, time] at the start of a line. Groups: 1-3 date parts, 4 am/pm before time, 5 h, 6 m, 7 s, 8 am/pm after time
const HEAD = /^\[?(\d{1,4})[./-](\d{1,2})[./-](\d{1,4})\.?,?\s+(午前|午後|오전|오후)?\s*(\d{1,2})[:.](\d{2})(?:[:.](\d{2}))?\s*([AaPp]\.?\s?[Mm]\.?|午前|午後|오전|오후)?\]?(?:\s[-–—]\s|:\s|\s)/;

export function cleanLine(s) { return s.replace(CLEAN, '').replace(/[\u202f\u00a0]/g, ' '); }

/** Works out the order of the date parts from all the lines: 'ymd' | 'dmy' | 'mdy'. */
export function dateOrder(heads) {
  let a12 = false, b12 = false, ampm = false;
  for (const h of heads) {
    if (h[1].length === 4) return 'ymd';
    if (+h[1] > 12) a12 = true;
    if (+h[2] > 12) b12 = true;
    if (h[8] || h[4]) ampm = true;
  }
  if (a12 && !b12) return 'dmy';
  if (b12 && !a12) return 'mdy';
  return ampm ? 'mdy' : 'dmy';
}

function toDate(h, order) {
  let y, mo, d;
  if (order === 'ymd') [y, mo, d] = [+h[1], +h[2], +h[3]];
  else if (order === 'dmy') [d, mo, y] = [+h[1], +h[2], +h[3]];
  else [mo, d, y] = [+h[1], +h[2], +h[3]];
  if (y < 100) y += 2000;
  let hr = +h[5];
  const ap = (h[8] || h[4] || '').toLowerCase().replace(/[.\s]/g, '');
  if (ap === 'pm' || ap === '午後' || ap === '오후') { if (hr < 12) hr += 12; } else if ((ap === 'am' || ap === '午前' || ap === '오전') && hr === 12) hr = 0;
  const dt = new Date(y, mo - 1, d, hr, +h[6], +(h[7] || 0));
  return isNaN(dt) ? null : dt;
}

const ATTACH = [
  /<(?:attached|添付|anexado|adjunto|angehängt|pièce jointe|allegato|bijgevoegd|прикреплено|첨부됨)[^:：]*[:：]\s*([^>]+)>/i,
  /^(\S+\.[A-Za-z0-9]{2,5})\s+\([^)]{2,40}\)\s*$/, // Android: "IMG-20231231-WA0001.jpg (file attached)" in any language
];

/**
 * parseChat(text, hasFile?) -> { messages: [{ts, from, text, sys, files: [name]}], order }
 * hasFile(name) says whether a media file with this name exists next to the chat.
 */
export function parseChat(text, hasFile = () => false) {
  const lines = text.split(/\r?\n/).map(cleanLine);
  const heads = [];
  for (const l of lines) { const h = l.match(HEAD); if (h) heads.push(h); if (heads.length > 4000) break; }
  const order = dateOrder(heads);
  const out = [];
  let cur = null;
  for (const l of lines) {
    const h = l.match(HEAD);
    if (!h) { if (cur) cur.text += (cur.text ? '\n' : '') + l; continue; }
    const rest = l.slice(h[0].length);
    const k = rest.indexOf(': ');
    const ts = toDate(h, order);
    if (k > 0 && k < 80 && !/^\u200e?(?:Messages and calls|メッセージと通話)/.test(rest)) cur = { ts, from: rest.slice(0, k).trim(), text: rest.slice(k + 2), sys: false, files: [] };
    else cur = { ts, from: '', text: rest, sys: true, files: [] };
    out.push(cur);
  }
  for (const m of out) {
    if (m.sys) continue;
    const ls = m.text.split('\n'); const keep = [];
    for (const line of ls) {
      let hit = null;
      for (const re of ATTACH) { const x = line.trim().match(re); if (x && (re === ATTACH[0] || hasFile(x[1].trim()))) { hit = x[1].trim(); break; } }
      if (!hit && hasFile(line.trim())) hit = line.trim();
      if (hit) m.files.push(hit); else keep.push(line);
    }
    m.text = keep.join('\n').trim();
  }
  return { messages: out, order };
}

/** A readable chat name from the export file name. */
export function chatName(fileName) {
  let n = fileName.replace(/\.(zip|txt)$/i, '').replace(/^_chat$/, '');
  n = n.replace(/^WhatsApp\s+(Chat|Unterhaltung|Chat de|Conversa|Discussion|Chat met|Sohbet|Czat)\s*(with|mit|con|com|avec|met|ile|z)?\s*[-–:]?\s*/i, '');
  n = n.replace(/\s*との\s*WhatsApp\s*トーク.*$/i, '').replace(/^WhatsApp\s*トーク\s*[-–:]?\s*/i, '').replace(/^WhatsApp\s*/i, '');
  return n.trim() || 'WhatsApp';
}
