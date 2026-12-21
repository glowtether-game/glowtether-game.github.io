// LINE "Save chat" / "Send chat history" text files -> one conversation. No DOM: tested in Node.
// Known shapes (iPhone and Android, Japanese and English):
//   [LINE] Chat history with Anna        /  [LINE] Annaとのトーク履歴        /  [LINE] Chat history in Friends
//   Saved on: 12/1/2024, 22:00           /  保存日時：2024/12/01 22:00
//   (blank)
//   Sat, 11/30/2024   or  2024/11/30(土)  or  2024.11.30 Saturday
//   10:05<TAB>Anna<TAB>Good morning      (also "AM 10:05", "10:05 AM", "午前10:05")
//   10:07<TAB>Anna<TAB>"two
//   lines"
//   10:08<TAB>Anna unsent a message.     (system line: no name column)

const pad = (n) => String(n).padStart(2, '0');

/** "Chat history with Anna" -> { name: 'Anna', group: false } */
export function chatTitle(line) {
  const s = String(line || '').replace(/^\ufeff/, '').replace(/^\[LINE\]\s*/, '').trim();
  let m;
  if ((m = s.match(/^Chat history (?:with|in) (.+)$/i))) return { name: m[1].trim(), group: /^Chat history in/i.test(s) };
  if ((m = s.match(/^(.+?)とのトーク履歴$/))) return { name: m[1].trim(), group: false };
  if ((m = s.match(/^(.+?)のトーク履歴$/))) return { name: m[1].trim(), group: true };
  if ((m = s.match(/^(.+?)與(.+)的聊天記錄$/))) return { name: m[2].trim(), group: false };
  return null;
}

/** A date line -> { y, m, d } or null. order: 'mdy' | 'dmy' for the slash form without a year first. */
export function dateLine(line, order = 'mdy') {
  const s = line.trim();
  let m = s.match(/^(\d{4})[/.\-年](\d{1,2})[/.\-月](\d{1,2})日?\s*(?:[(（][^)）]*[)）])?\s*[A-Za-z\u3000-\u9fff]*\.?$/);
  if (m) return { y: +m[1], m: +m[2], d: +m[3] };
  m = s.match(/^(?:[A-Za-z\u3000-\u9fff]{2,10}\.?,?\s+)?(\d{1,2})[/.](\d{1,2})[/.](\d{4})(?:\s*[(（][^)）]*[)）])?$/);
  if (m) { const [a, b] = [+m[1], +m[2]]; const dmy = order === 'dmy' || a > 12; return { y: +m[3], m: dmy ? b : a, d: dmy ? a : b }; }
  return null;
}

/** "10:05", "AM 10:05", "10:05 PM", "午後10:05" -> [hour, minute] or null */
export function timeOf(s) {
  const m = String(s).trim().match(/^(午前|午後|AM|PM|오전|오후)?\s*(\d{1,2}):(\d{2})\s*(AM|PM|a\.m\.|p\.m\.)?$/i);
  if (!m) return null;
  let h = +m[2]; const ap = (m[1] || m[4] || '').toLowerCase();
  if (/^(pm|p\.m\.|午後|오후)$/.test(ap) && h < 12) h += 12;
  if (/^(am|a\.m\.|午前|오전)$/.test(ap) && h === 12) h = 0;
  if (h > 23 || +m[3] > 59) return null;
  return [h, +m[3]];
}

const MEDIA = /^\[(Photo|Photos|Sticker|Video|File|Voice message|Album|Location|Contact|写真|スタンプ|動画|ファイル|ボイスメッセージ|アルバム|位置情報|連絡先|ノート|Note)\]$/i;

/** Parse the whole text. Returns { name, group, saved, messages: [{ ts, from, text, sys, kind }] } */
export function parseLine(text) {
  text = String(text).replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  let i = 0, head = null, saved = '';
  while (i < lines.length && !lines[i].trim()) i++;
  if (i < lines.length && (head = chatTitle(lines[i]))) i++;
  if (i < lines.length && /^(Saved on|保存日時|儲存日期)/i.test(lines[i].trim())) { saved = lines[i].replace(/^[^:：]+[:：]\s*/, '').trim(); i++; }
  // decide d/m/y order: any date line whose first number is > 12 means day first
  let order = 'mdy';
  for (const l of lines) { const m = l.trim().match(/^(?:[A-Za-z\u3000-\u9fff]{2,10}\.?,?\s+)?(\d{1,2})[/.](\d{1,2})[/.](\d{4})/); if (m && +m[1] > 12) { order = 'dmy'; break; } }
  const messages = []; let day = null, cur = null, open = false;
  for (; i < lines.length; i++) {
    const raw = lines[i];
    if (open) { // inside a quoted multi-line message
      if (raw.endsWith('"')) { cur.text = (cur.text + '\n' + raw.slice(0, -1)).replace(/""/g, '"'); open = false; } else cur.text += '\n' + raw;
      continue;
    }
    if (!raw.trim()) { if (cur) cur.blank = (cur.blank || 0) + 1; continue; }
    const d = dateLine(raw, order);
    if (d && !raw.includes('\t')) { day = d; cur = null; continue; }
    const parts = raw.split('\t');
    const tm = parts.length >= 2 ? timeOf(parts[0]) : null;
    if (tm && day) {
      const ts = new Date(day.y, day.m - 1, day.d, tm[0], tm[1]);
      if (parts.length >= 3) {
        let body = parts.slice(2).join('\t');
        if (body.startsWith('"') && !(body.length > 1 && body.endsWith('"'))) { open = true; body = body.slice(1); }
        cur = { ts, from: parts[1].trim(), text: body, sys: !parts[1].trim() };
        if (MEDIA.test(body.trim())) cur.kind = body.trim().slice(1, -1);
      } else cur = { ts, from: '', text: parts[1], sys: true };
      messages.push(cur);
      continue;
    }
    // a line that is not a message: continuation of the previous message (LINE does not always quote)
    if (cur) { cur.text += '\n'.repeat((cur.blank || 0) + 1) + raw; cur.blank = 0; }
  }
  for (const m of messages) delete m.blank;
  return { name: head ? head.name : '', group: head ? head.group : false, saved, messages };
}

/** Merge several exports of the same chat: keeps every message once, in time order. */
export function mergeExports(chats) {
  const seen = new Set(), out = [];
  for (const c of chats) for (const m of c.messages) { const k = `${m.ts ? m.ts.getTime() : ''}|${m.from}|${m.text}`; if (seen.has(k)) continue; seen.add(k); out.push(m); }
  out.sort((a, b) => (a.ts || 0) - (b.ts || 0));
  return { ...chats[0], messages: out };
}

export const stampKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
