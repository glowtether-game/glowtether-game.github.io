// One mail shape for Pstpeek, whatever it came from (PST/OST via pst-extractor, or Mac Outlook OLM):
// { id, folder, cls, subject, from, fromAddr, to, cc, bcc, date: Date|null, text, html, headers, attachments: [{ name, size, mime, get: () => Promise<Uint8Array> }],
//   contact?: {...}, event?: { start, end, location } }
// and the writers: EML (RFC 5322 + MIME), MBOX, contacts CSV, calendar ICS.

const enc = new TextEncoder();
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return (typeof btoa === 'function' ? btoa(s) : Buffer.from(s, 'binary').toString('base64')).replace(/.{1,76}/g, '$&\r\n'); };
const b64s = (s) => b64(enc.encode(s));
/** Encoded-word for headers with non-ASCII text */
export function hdr(s) { s = String(s ?? '').replace(/[\r\n]+/g, ' '); return /[^\x20-\x7e]/.test(s) ? '=?UTF-8?B?' + b64s(s).replace(/\r\n/g, '') + '?=' : s; }
const pad = (n) => String(n).padStart(2, '0');
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const rfcDate = (d) => `${DAYS[d.getUTCDay()]}, ${pad(d.getUTCDate())} ${MON[d.getUTCMonth()]} ${d.getUTCFullYear()} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} +0000`;
const addr = (name, a) => (a && name && name !== a ? `${hdr(name)} <${a}>` : a ? `<${a}>` : hdr(name || ''));

/** mail -> EML bytes. Attachments are read through att.get(). */
export async function toEml(m) {
  const bnd = '----=_Pstpeek_' + Math.random().toString(36).slice(2), alt = bnd + '_alt';
  const H = [];
  if (m.date) H.push('Date: ' + rfcDate(m.date));
  H.push('From: ' + addr(m.from, m.fromAddr));
  if (m.to) H.push('To: ' + hdr(m.to));
  if (m.cc) H.push('Cc: ' + hdr(m.cc));
  if (m.bcc) H.push('Bcc: ' + hdr(m.bcc));
  H.push('Subject: ' + hdr(m.subject || ''));
  if (m.messageId) H.push('Message-ID: ' + m.messageId);
  H.push('MIME-Version: 1.0', 'X-Converted-By: Pstpeek');
  const text = m.text || '', html = m.html || '';
  const bodyPart = html && text
    ? `Content-Type: multipart/alternative; boundary="${alt}"\r\n\r\n--${alt}\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64s(text)}--${alt}\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64s(html)}--${alt}--\r\n`
    : `Content-Type: ${html ? 'text/html' : 'text/plain'}; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64s(html || text)}`;
  if (!m.attachments || !m.attachments.length) return enc.encode(H.join('\r\n') + '\r\n' + bodyPart);
  let out = H.join('\r\n') + `\r\nContent-Type: multipart/mixed; boundary="${bnd}"\r\n\r\nThis is a multi-part message in MIME format.\r\n--${bnd}\r\n` + bodyPart;
  for (const a of m.attachments) {
    let data; try { data = await a.get(); } catch (e) { continue; }
    const nm = hdr(a.name || 'attachment');
    out += `\r\n--${bnd}\r\nContent-Type: ${a.mime || 'application/octet-stream'}; name="${nm}"\r\nContent-Disposition: attachment; filename="${nm}"\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(data)}`;
  }
  return enc.encode(out + `\r\n--${bnd}--\r\n`);
}

/** Several EML byte arrays -> one MBOX ("From " lines, ">From " quoting) */
export function toMbox(items) {
  const parts = [];
  for (const { mail, eml } of items) {
    const d = mail.date || new Date(0);
    const from = (mail.fromAddr || 'unknown@unknown').replace(/\s/g, '');
    parts.push(enc.encode(`From ${from} ${DAYS[d.getUTCDay()]} ${MON[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, ' ')} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())} ${d.getUTCFullYear()}\n`));
    const txt = new TextDecoder().decode(eml).replace(/\r\n/g, '\n').replace(/^(>*From )/gm, '>$1');
    parts.push(enc.encode(txt.endsWith('\n') ? txt + '\n' : txt + '\n\n'));
  }
  const len = parts.reduce((a, p) => a + p.length, 0), u = new Uint8Array(len); let o = 0; for (const p of parts) { u.set(p, o); o += p.length; }
  return u;
}

export function contactRows(contacts) {
  return [['Name', 'Email', 'Email 2', 'Mobile', 'Business phone', 'Home phone', 'Company', 'Job title', 'Address', 'Notes'],
    ...contacts.map((c) => [c.name, c.email, c.email2, c.mobile, c.business, c.home, c.company, c.title, c.address, c.note])];
}

const icsEsc = (s) => String(s ?? '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const icsDate = (d) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;
const fold = (l) => { const out = []; while (l.length > 74) { out.push(l.slice(0, 74)); l = ' ' + l.slice(74); } out.push(l); return out.join('\r\n'); };
export function toIcs(events) {
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Daily Picks//Pstpeek//EN', 'CALSCALE:GREGORIAN'];
  events.forEach((e, i) => {
    if (!e.start) return;
    L.push('BEGIN:VEVENT', `UID:pstpeek-${i}-${+e.start}@local`, `DTSTAMP:${icsDate(new Date())}`, `DTSTART:${icsDate(e.start)}`, `DTEND:${icsDate(e.end || e.start)}`, fold('SUMMARY:' + icsEsc(e.subject)));
    if (e.location) L.push(fold('LOCATION:' + icsEsc(e.location)));
    if (e.text) L.push(fold('DESCRIPTION:' + icsEsc(e.text)));
    L.push('END:VEVENT');
  });
  L.push('END:VCALENDAR');
  return L.join('\r\n') + '\r\n';
}

/** Plain text from HTML (for search and for mails that only have HTML) */
export const htmlText = (h) => String(h || '').replace(/<(style|script)[\s\S]*?<\/\1>/gi, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|li|h\d)>/gi, '\n').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\n{3,}/g, '\n\n').trim();
