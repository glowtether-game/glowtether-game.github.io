// Your own posts from the Facebook / Instagram "Download your information" (JSON) -> posts by year. No DOM: tested in Node.
// Facebook: your_facebook_activity/posts/your_posts__check_ins__photos_and_videos_1.json (older: posts/your_posts_1.json)
//   [{ timestamp, data: [{ post: "text" }], attachments: [{ data: [{ media: { uri, creation_timestamp, title, description } }, { place: { name } }, { external_context: { url } }] }], title }]
// Instagram: your_instagram_activity/media/posts_1.json (older: content/posts_1.json)
//   [{ media: [{ uri, creation_timestamp, title }], title?, creation_timestamp? }]   (one-photo posts keep the caption in media[0].title)
// Meta writes text as UTF-8 bytes read as Latin-1 ("Ã©" for "é"); fixText puts it right.

export function fixText(s) {
  s = String(s ?? '');
  if (!/[\u0080-\u00ff]/.test(s) || /[^\u0000-\u00ff]/.test(s)) return s;
  const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch (e) { return s; }
}

export function postFileKind(path) {
  const p = path.toLowerCase();
  if (/(^|\/)(your_facebook_activity\/)?posts\/(your_posts(__check_ins__photos_and_videos)?_\d+|your_posts)\.json$/.test(p)) return 'facebook';
  if (/(^|\/)(your_instagram_activity\/)?(media|content)\/posts_\d+\.json$/.test(p)) return 'instagram';
  return null;
}

const sec = (v) => (v ? new Date(+v * 1000) : null);

/** One parsed file -> posts [{ ts, text, media: [{ uri, ts, caption, kind }], place, link, source }] */
export function readPosts(arr, source) {
  if (!Array.isArray(arr)) arr = arr && (arr.status_updates || arr.posts || arr.photos || []);
  const out = [];
  for (const x of arr || []) {
    if (!x || typeof x !== 'object') continue;
    const media = []; let place = '', link = '';
    if (source === 'facebook') {
      for (const a of x.attachments || []) for (const d of a.data || []) {
        if (d.media && d.media.uri) media.push({ uri: d.media.uri, ts: sec(d.media.creation_timestamp), caption: fixText(d.media.description || d.media.title || '') });
        if (d.place && d.place.name) place = fixText(d.place.name);
        if (d.external_context && d.external_context.url) link = d.external_context.url;
      }
      const text = (x.data || []).map((d) => d.post).filter(Boolean).map(fixText).join('\n');
      const ts = sec(x.timestamp) || media[0]?.ts;
      if (!ts || (!text && !media.length)) continue;
      out.push({ ts, text, media: media.map((m) => ({ ...m, caption: m.caption === text ? '' : m.caption })), place, link, source, title: fixText(x.title || '') });
    } else {
      for (const m of x.media || []) if (m.uri) media.push({ uri: m.uri, ts: sec(m.creation_timestamp), caption: fixText(m.title || '') });
      let text = fixText(x.title || '');
      if (!text && media.length === 1) { text = media[0].caption; media[0].caption = ''; }
      const ts = sec(x.creation_timestamp) || media[0]?.ts;
      if (!ts || (!text && !media.length)) continue;
      out.push({ ts, text, media: media.map((m) => ({ ...m, caption: m.caption === text ? '' : m.caption })), place, link, source, title: '' });
    }
  }
  for (const p of out) for (const m of p.media) m.kind = kindOfUri(m.uri);
  return out;
}

export function kindOfUri(u) {
  if (/\.(jpe?g|png|gif|webp)$/i.test(u)) return 'image';
  if (/\.(mp4|mov|m4v|webm)$/i.test(u)) return 'video';
  return 'file';
}

/** Join files, drop the same post read twice, newest last. */
export function mergePosts(lists) {
  const seen = new Set(), out = [];
  for (const l of lists) for (const p of l) { const k = p.source + p.ts.getTime() + '|' + p.text.slice(0, 40) + '|' + p.media.length; if (seen.has(k)) continue; seen.add(k); out.push(p); }
  return out.sort((a, b) => a.ts - b.ts);
}

export const yearsOf = (posts) => [...new Set(posts.map((p) => p.ts.getFullYear()))].sort((a, b) => a - b);

/** Find the file of a media uri among the download's paths: the uri is relative to the download root, the zip may add a folder. */
export function resolver(paths) {
  const byTail = new Map();
  const tail = (p, n) => p.split('/').slice(-n).join('/').toLowerCase();
  for (const p of paths) for (const n of [4, 3, 2]) { const k = n + ':' + tail(p, n); if (!byTail.has(k)) byTail.set(k, p); }
  return (uri) => { for (const n of [4, 3, 2]) { const hit = byTail.get(n + ':' + tail(uri, n)); if (hit) return hit; } return null; };
}

// ---- the book layout (no canvas here: the app gives measure(text, font, width) -> lines) ----
export const SIZES = { a4: [595.28, 841.89], letter: [612, 792], '6x9': [432, 648] };

/**
 * posts (one or more years) -> pages of drawing steps, in points.
 * opts: { size: 'a4'|'letter'|'6x9', layout: 'flow'|'page' (one post per page)|'grid' (photos big, text small), captions: bool, places: bool, title, measure, fmtDate(ts), fmtYear(y) }
 * Each page: { items: [{ t: 'text', x, y, w, font, lines, lh, color } | { t: 'img', x, y, w, h, ref } | { t: 'line', x, y, w }] }
 * Image size comes from opts.dims(ref) -> [w, h] (pixels) or a 4:3 box.
 */
export function layoutBook(posts, opts) {
  const [W, H] = SIZES[opts.size] || SIZES.a4;
  const M = W < 500 ? 40 : 54, CW = W - 2 * M;
  const S = W < 500 ? 0.86 : 1;
  const F = { body: `${Math.round(11 * S)}px serif`, date: `bold ${Math.round(10 * S)}px sans-serif`, small: `${Math.round(9 * S)}px sans-serif`, year: `bold ${Math.round(40 * S)}px serif`, head: `bold ${Math.round(24 * S)}px serif` };
  const LH = { body: 15 * S, date: 13 * S, small: 12 * S };
  const pages = []; let page = null, y = 0;
  const newPage = () => { page = { items: [] }; pages.push(page); y = M; };
  const room = (h) => { if (!page || y + h > H - M) { newPage(); return false; } return true; };
  // title page
  newPage();
  page.items.push({ t: 'text', x: W / 2, y: H * 0.38, w: CW, font: F.head, lines: opts.measure(opts.title || '', F.head, CW), lh: 30 * S, align: 'center' });
  if (opts.subtitle) page.items.push({ t: 'text', x: W / 2, y: H * 0.38 + 44 * S, w: CW, font: F.body, lines: opts.measure(opts.subtitle, F.body, CW), lh: LH.body, align: 'center', color: '#555' });
  let year = null;
  for (const p of posts) {
    const yr = p.ts.getFullYear();
    if (yr !== year) { year = yr; newPage(); page.items.push({ t: 'text', x: W / 2, y: H * 0.42, w: CW, font: F.year, lines: [opts.fmtYear ? opts.fmtYear(yr) : String(yr)], lh: 44 * S, align: 'center' }); newPage(); }
    if (opts.layout === 'page' && page.items.length) newPage();
    const head = opts.fmtDate(p.ts) + (opts.places && p.place ? ' · ' + p.place : '');
    const textLines = p.text ? opts.measure(p.text, opts.layout === 'grid' ? F.small : F.body, CW) : [];
    const imgs = p.media.filter((m) => m.kind === 'image');
    const vids = p.media.filter((m) => m.kind !== 'image');
    // photo rows: 1 photo full width, 2 side by side, 3+ in rows of 2 (grid layout: rows of 3)
    const per = imgs.length <= 1 ? 1 : opts.layout === 'grid' && imgs.length > 2 ? 3 : 2;
    const gap = 6;
    const rows = []; for (let i = 0; i < imgs.length; i += per) rows.push(imgs.slice(i, i + per));
    const maxH = (H - 2 * M) * (opts.layout === 'grid' ? 0.42 : 0.55);
    room(LH.date + 4);
    page.items.push({ t: 'text', x: M, y, w: CW, font: F.date, lines: [head], lh: LH.date, color: '#666' }); y += LH.date + 4;
    const tl = opts.layout === 'grid' ? LH.small : LH.body;
    for (let i = 0; i < textLines.length;) { // text may run over pages
      if (!room(tl)) {}
      const fit = Math.max(1, Math.floor((H - M - y) / tl)); const part = textLines.slice(i, i + fit);
      page.items.push({ t: 'text', x: M, y, w: CW, font: opts.layout === 'grid' ? F.small : F.body, lines: part, lh: tl }); y += part.length * tl; i += part.length;
    }
    if (textLines.length) y += 6;
    for (const r of rows) {
      const cw = (CW - gap * (r.length - 1)) / r.length;
      const hs = r.map((m) => { const d = (opts.dims && opts.dims(m)) || [4, 3]; return Math.min(maxH, cw * (d[1] / d[0])); });
      const rh = Math.max(...hs);
      const capLines = opts.captions ? r.map((m) => (m.caption ? opts.measure(m.caption, F.small, cw).slice(0, 3) : [])) : r.map(() => []);
      const ch = Math.max(0, ...capLines.map((l) => l.length)) * LH.small;
      room(rh + ch + gap);
      r.forEach((m, k) => {
        const d = (opts.dims && opts.dims(m)) || [4, 3]; let w = cw, h = cw * (d[1] / d[0]); if (h > rh) { h = rh; w = h * (d[0] / d[1]); }
        const x = M + k * (cw + gap) + (cw - w) / 2;
        page.items.push({ t: 'img', x, y, w, h, ref: m });
        if (capLines[k].length) page.items.push({ t: 'text', x: M + k * (cw + gap), y: y + rh + 2, w: cw, font: F.small, lines: capLines[k], lh: LH.small, color: '#555' });
      });
      y += rh + ch + gap;
    }
    if (vids.length) { room(LH.small); page.items.push({ t: 'text', x: M, y, w: CW, font: F.small, lines: [vids.map((v) => '▶ ' + v.uri.split('/').pop()).join('   ')], lh: LH.small, color: '#777' }); y += LH.small; }
    if (opts.layout !== 'page') { y += 10; if (y < H - M - 12) { page.items.push({ t: 'line', x: M + CW * 0.4, y: y - 5, w: CW * 0.2 }); } y += 6; }
  }
  return { pages, W, H };
}

/** A PDF made of one JPEG picture per page. pages: [{ w, h (points), jpeg: Uint8Array, px: [width, height] }] -> Uint8Array */
export function pdfOfJpegs(pages, title = '') {
  const enc = new TextEncoder(); const parts = []; let len = 0; const offs = [];
  const put = (x) => { const u = typeof x === 'string' ? enc.encode(x) : x; parts.push(u); len += u.length; };
  const obj = (n, body) => { offs[n] = len; put(`${n} 0 obj\n`); for (const b of [].concat(body)) put(b); put('\nendobj\n'); };
  put('%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n');
  const N = pages.length; const kids = pages.map((_, i) => `${3 + i * 3} 0 R`).join(' ');
  const pdfStr = (s) => '(' + String(s).replace(/[\\()]/g, '\\$&').replace(/[^\x20-\x7e]/g, '') + ')';
  obj(1, `<< /Type /Catalog /Pages 2 0 R >>`);
  obj(2, `<< /Type /Pages /Kids [${kids}] /Count ${N} >>`);
  pages.forEach((p, i) => {
    const pn = 3 + i * 3, cn = pn + 1, im = pn + 2;
    const w = p.w.toFixed(2), h = p.h.toFixed(2);
    obj(pn, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /I${i} ${im} 0 R >> >> /Contents ${cn} 0 R >>`);
    const cs = `q ${w} 0 0 ${h} 0 0 cm /I${i} Do Q`;
    obj(cn, [`<< /Length ${cs.length} >>\nstream\n`, cs, '\nendstream']);
    obj(im, [`<< /Type /XObject /Subtype /Image /Width ${p.px[0]} /Height ${p.px[1]} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`, p.jpeg, '\nendstream']);
  });
  const info = 3 + N * 3;
  obj(info, `<< /Title ${pdfStr(title)} /Producer (Postbook) >>`);
  const xref = len;
  put(`xref\n0 ${info + 1}\n0000000000 65535 f \n`);
  for (let n = 1; n <= info; n++) put(String(offs[n]).padStart(10, '0') + ' 00000 n \n');
  put(`trailer\n<< /Size ${info + 1} /Root 1 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  const out = new Uint8Array(len); let o = 0; for (const u of parts) { out.set(u, o); o += u.length; }
  return out;
}

/** Width and height from the first bytes of a JPEG, PNG, GIF or WebP (no decoding), or null. */
export function imgSize(u) {
  if (u[0] === 0x89 && u[1] === 0x50) return [(u[16] << 24 | u[17] << 16 | u[18] << 8 | u[19]) >>> 0, (u[20] << 24 | u[21] << 16 | u[22] << 8 | u[23]) >>> 0];
  if (u[0] === 0x47 && u[1] === 0x49) return [u[6] | u[7] << 8, u[8] | u[9] << 8];
  if (u[0] === 0x52 && u[8] === 0x57) { // RIFF....WEBP
    const k = String.fromCharCode(u[12], u[13], u[14], u[15]);
    if (k === 'VP8X') return [1 + (u[24] | u[25] << 8 | u[26] << 16), 1 + (u[27] | u[28] << 8 | u[29] << 16)];
    if (k === 'VP8 ') return [(u[26] | u[27] << 8) & 0x3fff, (u[28] | u[29] << 8) & 0x3fff];
    if (k === 'VP8L') { const b = u[21] | u[22] << 8 | u[23] << 16 | u[24] << 24; return [(b & 0x3fff) + 1, ((b >> 14) & 0x3fff) + 1]; }
  }
  if (u[0] === 0xff && u[1] === 0xd8) {
    let p = 2; let orient = 1;
    while (p + 9 < u.length) {
      if (u[p] !== 0xff) { p++; continue; }
      const m = u[p + 1]; const len = u[p + 2] << 8 | u[p + 3];
      if (m === 0xe1 && u[p + 4] === 0x45 && u[p + 5] === 0x78) orient = exifOrientation(u, p + 10, len - 8) || orient;
      if ((m >= 0xc0 && m <= 0xc3) || (m >= 0xc5 && m <= 0xc7) || (m >= 0xc9 && m <= 0xcb) || (m >= 0xcd && m <= 0xcf)) { const h = u[p + 5] << 8 | u[p + 6], w = u[p + 7] << 8 | u[p + 8]; return orient >= 5 ? [h, w] : [w, h]; }
      p += 2 + len;
    }
  }
  return null;
}
function exifOrientation(u, t, len) {
  const le = u[t] === 0x49; const r16 = (o) => (le ? u[t + o] | u[t + o + 1] << 8 : u[t + o] << 8 | u[t + o + 1]); const r32 = (o) => (le ? (u[t + o] | u[t + o + 1] << 8 | u[t + o + 2] << 16 | u[t + o + 3] << 24) : (u[t + o] << 24 | u[t + o + 1] << 16 | u[t + o + 2] << 8 | u[t + o + 3])) >>> 0;
  const ifd = r32(4); if (ifd + 2 > len) return 0; const n = r16(ifd);
  for (let i = 0; i < n; i++) { const e = ifd + 2 + i * 12; if (e + 12 > len) break; if (r16(e) === 0x0112) return r16(e + 8); }
  return 0;
}

/** Word wrap with a measuring function: words for Latin text, characters for Japanese/Chinese. */
export function wrap(text, width, measureWidth) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const toks = para.match(/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u303f]|[^\s\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef\u3000-\u303f]+\s*|\s+/g) || [''];
    let line = '';
    for (const tk of toks) {
      if (measureWidth(line + tk) <= width || !line) { line += tk; while (measureWidth(line) > width && line.length > 1) { let k = line.length - 1; while (k > 1 && measureWidth(line.slice(0, k)) > width) k--; out.push(line.slice(0, k)); line = line.slice(k); } }
      else { out.push(line.trimEnd()); line = tk.trimStart(); }
    }
    out.push(line.trimEnd());
  }
  return out;
}
