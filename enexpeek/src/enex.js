// Evernote .enex export -> notes. Works on text chunks so very large files are read note by note. No DOM: tested in Node.

export function md5(bytes) {
  const K = new Uint32Array(64), S = [7, 12, 17, 22, 5, 9, 14, 20, 4, 11, 16, 23, 6, 10, 15, 21];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0;
  const n = bytes.length, len = ((n + 8) >>> 6) + 1, M = new Uint32Array(len * 16);
  for (let i = 0; i < n; i++) M[i >> 2] |= bytes[i] << ((i % 4) * 8);
  M[n >> 2] |= 0x80 << ((n % 4) * 8); M[len * 16 - 2] = (n * 8) >>> 0; M[len * 16 - 1] = Math.floor(n / 0x20000000);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let o = 0; o < M.length; o += 16) {
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++) {
      let F, g;
      if (i < 16) { F = (B & C) | (~B & D); g = i; } else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; } else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; } else { F = C ^ (B | ~D); g = (7 * i) % 16; }
      F = (F + A + K[i] + M[o + g]) >>> 0; A = D; D = C; C = B;
      const s = S[(i >> 4) * 4 + (i % 4)]; B = (B + ((F << s) | (F >>> (32 - s)))) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  return [a0, b0, c0, d0].map((x) => [0, 8, 16, 24].map((s) => ((x >>> s) & 255).toString(16).padStart(2, '0')).join('')).join('');
}

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const unxml = (s) => String(s || '').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e.toLowerCase()]);
const tagText = (s, tag) => { const m = s.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i')); return m ? m[1] : ''; };
const cdata = (s) => { const m = s.match(/<!\[CDATA\[([\s\S]*?)\]\]>/); return m ? m[1] : unxml(s); };
export function enDate(s) { const m = String(s || '').match(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/); return m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])) : null; }
function b64(s) {
  const clean = s.replace(/[^A-Za-z0-9+/]/g, '');
  if (typeof atob === 'function') { const bin = atob(clean); const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  return new Uint8Array(Buffer.from(clean, 'base64'));
}

/** One <note>…</note> string -> note with resources [{hash, mime, name, bytes}] and html where en-media points to "res:<hash>". */
export function parseNote(xml, id) {
  const title = unxml(tagText(xml, 'title'));
  const content = cdata(tagText(xml, 'content'));
  const tags = [...xml.matchAll(/<tag>([\s\S]*?)<\/tag>/gi)].map((m) => unxml(m[1]).trim()).filter(Boolean);
  const resources = [...xml.matchAll(/<resource>([\s\S]*?)<\/resource>/gi)].map((m) => {
    const r = m[1], bytes = b64(tagText(r, 'data'));
    const attrs = tagText(r, 'resource-attributes');
    return { hash: md5(bytes), mime: unxml(tagText(r, 'mime')).trim(), name: unxml(tagText(attrs, 'file-name')).trim(), bytes };
  });
  const byHash = new Map(resources.map((r) => [r.hash, r]));
  let html = (content.match(/<en-note[^>]*>([\s\S]*)<\/en-note>/i) || ['', content])[1];
  html = html.replace(/<en-media\b([^>]*?)\/?>(?:\s*<\/en-media>)?/gi, (m, a) => {
    const hash = ((a.match(/hash="([0-9a-f]+)"/i) || [])[1] || '').toLowerCase(), type = (a.match(/type="([^"]+)"/i) || [])[1] || '';
    const r = byHash.get(hash);
    if (/^image\//.test(type)) { if (r) r.inline = true; return `<img src="res:${hash}" alt="${(r && r.name) || 'image'}">`; }
    return `<span>📎 ${(r && r.name) || type}</span>`;
  });
  html = html.replace(/<en-todo\b([^>]*?)\/?>(?:<\/en-todo>)?/gi, (m, a) => `<input type="checkbox"${/checked="true"/i.test(a) ? ' checked' : ''}>`);
  html = html.replace(/<en-crypt\b[\s\S]*?<\/en-crypt>/gi, '<em>[encrypted text]</em>');
  const text = html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&[a-z#0-9]+;/gi, (e) => unxml(e)).replace(/\s+/g, ' ').trim();
  return { id, title, html, text, created: enDate(tagText(xml, 'created')), updated: enDate(tagText(xml, 'updated')), tags, pinned: false, archived: false, trashed: false, color: '', resources };
}

/** Splits a stream of text into <note> strings. feed(text) returns the complete notes found so far. */
export function noteSplitter() {
  let buf = '';
  return (chunk, last = false) => {
    buf += chunk; const out = [];
    for (;;) { const s = buf.indexOf('<note>'); const e = buf.indexOf('</note>', s); if (s < 0 || e < 0) break; out.push(buf.slice(s, e + 7)); buf = buf.slice(e + 7); }
    if (buf.length > 1e6 && buf.indexOf('<note>') < 0) buf = buf.slice(-20);
    if (last) buf = '';
    return out;
  };
}
