// Turns single mails (.eml files and Outlook .msg files) into one mbox in memory, so the mbox viewer can show them.
// .msg is read with msgreader (ISC licence) in vendor/msgreader.js.

const enc = new TextEncoder();
const b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s).replace(/.{76}/g, '$&\r\n'); };
const hdrWord = (s) => (/[^\x20-\x7e]/.test(s || '') ? `=?UTF-8?B?${b64(enc.encode(s)).replace(/\r\n/g, '')}?=` : s || '');
const addr = (name, email) => (name && name !== email ? `${hdrWord(name)} <${email || ''}>` : email || hdrWord(name || ''));
const rfcDate = (d) => (d && !isNaN(d) ? d.toUTCString().replace('GMT', '+0000') : new Date().toUTCString().replace('GMT', '+0000'));

/** One .msg (ArrayBuffer) -> RFC 822 bytes. */
export function msgToEml(buf, MsgReader) {
  const r = new MsgReader(buf);
  const d = r.getFileData();
  if (d.error) throw new Error(d.error);
  const date = new Date(d.messageDeliveryTime || d.clientSubmitTime || d.creationTime || Date.now());
  const rec = (type) => (d.recipients || []).filter((x) => (x.recipType || 'to') === type).map((x) => addr(x.name, x.smtpAddress || x.email)).join(', ');
  const boundary = 'mp-' + Math.random().toString(36).slice(2);
  const alt = 'alt-' + Math.random().toString(36).slice(2);
  let html = typeof d.bodyHtml === 'string' ? d.bodyHtml : d.html ? new TextDecoder().decode(d.html) : '';
  const text = d.body || '';
  const head = [
    (d.senderName || d.senderSmtpAddress || d.senderEmail) ? `From: ${addr(d.senderName, d.senderSmtpAddress || d.senderEmail)}` : '', rec('to') ? `To: ${rec('to')}` : '', rec('cc') ? `Cc: ${rec('cc')}` : '', `Subject: ${hdrWord(d.subject || '')}`,
    `Date: ${rfcDate(date)}`, 'MIME-Version: 1.0', `Content-Type: multipart/mixed; boundary="${boundary}"`,
  ].filter((x) => x !== '').join('\r\n') + '\r\n';
  const parts = [`--${boundary}\r\nContent-Type: multipart/alternative; boundary="${alt}"\r\n\r\n--${alt}\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(enc.encode(text))}\r\n` +
    (html ? `--${alt}\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n${b64(enc.encode(html))}\r\n` : '') + `--${alt}--\r\n`];
  for (const a of d.attachments || []) {
    try {
      const at = r.getAttachment(a); const name = at.fileName || a.fileName || a.name || 'attachment';
      const cid = a.pidContentId ? `Content-ID: <${a.pidContentId}>\r\n` : '';
      parts.push(`--${boundary}\r\nContent-Type: ${a.attachMimeTag || 'application/octet-stream'}; name="${hdrWord(name)}"\r\nContent-Disposition: ${cid && a.attachmentHidden ? 'inline' : 'attachment'}; filename="${hdrWord(name)}"\r\n${cid}Content-Transfer-Encoding: base64\r\n\r\n${b64(at.content)}\r\n`);
    } catch (e) {}
  }
  if (parts.length === 1) { // no attachments: the mail is just text and HTML
    const top = head.replace(`multipart/mixed; boundary="${boundary}"`, `multipart/alternative; boundary="${alt}"`);
    return enc.encode(top + '\r\n' + parts[0].slice(parts[0].indexOf(`--${alt}\r\nContent-Type: text/plain`)));
  }
  return enc.encode(head + '\r\n' + parts.join('') + `--${boundary}--\r\n`);
}

/** mboxrd: lines starting with (>*)From get one more ">". */
export function escapeFrom(u8) {
  let hits = 0;
  const isFrom = (i) => { let j = i; while (u8[j] === 62) j++; return u8[j] === 70 && u8[j + 1] === 114 && u8[j + 2] === 111 && u8[j + 3] === 109 && u8[j + 4] === 32; };
  for (let i = 0; i < u8.length; i++) if ((i === 0 || u8[i - 1] === 10) && isFrom(i)) hits++;
  if (!hits) return u8;
  const out = new Uint8Array(u8.length + hits); let o = 0;
  for (let i = 0; i < u8.length; i++) { if ((i === 0 || u8[i - 1] === 10) && isFrom(i)) out[o++] = 62; out[o++] = u8[i]; }
  return out;
}

/** files: [{ name, bytes: Uint8Array }] (.eml or .msg). Returns a Blob in mbox form. */
export function toMbox(files, MsgReader) {
  const parts = [];
  for (const f of files) {
    let eml = /\.msg$/i.test(f.name) ? msgToEml(f.bytes.buffer.slice(f.bytes.byteOffset, f.bytes.byteOffset + f.bytes.byteLength), MsgReader) : f.bytes;
    // the separator line; mbox readers look for "From " at the start of a line
    parts.push(enc.encode(`From mailpeek@local ${new Date().toUTCString()}\n`), escapeFrom(eml), enc.encode('\n\n'));
  }
  return new Blob(parts, { type: 'application/mbox' });
}
