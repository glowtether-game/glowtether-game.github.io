// WARC web archives (.warc and .warc.gz, from wget --warc-file, Webrecorder/ArchiveWeb.page, Browsertrix, Heritrix):
// lists every captured page and file, shows HTTP responses, and saves the files with their original paths.
import { bytesOf, expand, base, td, gunzip, sniffType, htmlText, tally, byCount } from '../vendor/util.js';

/** split a multi-member gzip (one member per record) into its members and inflate each */
export function gunzipMembers(b) {
  const starts = []; for (let i = 0; i + 3 < b.length; i++) if (b[i] === 0x1f && b[i + 1] === 0x8b && b[i + 2] === 8 && b[i + 3] < 32) starts.push(i);
  const parts = []; let k = 0;
  while (k < starts.length) { let ok = false; for (let j = k + 1; j <= starts.length; j++) { const end = j < starts.length ? starts[j] : b.length; try { parts.push(gunzip(b.subarray(starts[k], end))); k = j; ok = true; break; } catch (e) { /* the next magic was inside compressed data */ } } if (!ok) break; }
  const tot = parts.reduce((a, p) => a + p.length, 0); const out = new Uint8Array(tot); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; } return out;
}
const find = (b, seq, from) => { outer: for (let i = from; i <= b.length - seq.length; i++) { for (let j = 0; j < seq.length; j++) if (b[i + j] !== seq[j]) continue outer; return i; } return -1; };
const CRLF2 = [13, 10, 13, 10];
const headers = (txt) => { const h = {}; for (const l of txt.split(/\r?\n/).slice(1)) { const m = l.match(/^([^:]+):\s*(.*)$/); if (m) h[m[1].toLowerCase()] = m[2]; } return h; };
export function readWarc(b) {
  const recs = []; let p = 0;
  while (p < b.length) {
    while (p < b.length && (b[p] === 13 || b[p] === 10)) p++; if (p >= b.length) break;
    if (td(b.subarray(p, p + 5)) !== 'WARC/') break;
    const he = find(b, CRLF2, p); if (he < 0) break; const head = td(b.subarray(p, he)); const h = headers(head); const len = +h['content-length'] || 0;
    const block = b.subarray(he + 4, he + 4 + len); recs.push({ type: h['warc-type'], uri: (h['warc-target-uri'] || '').replace(/^<|>$/g, ''), date: h['warc-date'] ? new Date(h['warc-date']) : null, ctype: h['content-type'] || '', id: h['warc-record-id'], block, headers: h });
    p = he + 4 + len;
  }
  return recs;
}
/** HTTP response block -> status, headers, body (de-chunked; gzip bodies inflated) */
export function http(block) {
  const he = find(block, CRLF2, 0); if (he < 0) return null; const head = td(block.subarray(0, he)); const m = head.match(/^HTTP\/[\d.]+ (\d{3})/); if (!m) return null;
  const h = headers(head); let body = block.subarray(he + 4);
  if (/chunked/i.test(h['transfer-encoding'] || '')) { const parts = []; let p = 0; for (;;) { const e = find(body, [13, 10], p); if (e < 0) break; const n = parseInt(td(body.subarray(p, e)), 16); if (!n) break; parts.push(body.subarray(e + 2, e + 2 + n)); p = e + 2 + n + 2; } const tot = parts.reduce((a, x) => a + x.length, 0); const o = new Uint8Array(tot); let k = 0; for (const x of parts) { o.set(x, k); k += x.length; } body = o; }
  if (/gzip/i.test(h['content-encoding'] || '')) { try { body = gunzip(body); } catch (e) {} }
  return { status: +m[1], headers: h, mime: (h['content-type'] || '').split(';')[0].trim().toLowerCase(), charset: ((h['content-type'] || '').match(/charset=([\w-]+)/i) || [, ''])[1], body };
}
const pathFor = (uri, mime) => { try { const u = new URL(uri); let p = u.host + decodeURIComponent(u.pathname); if (p.endsWith('/')) p += 'index.html'; else if (!/\.[a-z0-9]{1,5}$/i.test(p) && /html/.test(mime)) p += '.html'; if (u.search) p = p.replace(/(\.[a-z0-9]{1,5})?$/i, (e) => '_' + u.search.slice(1).replace(/[^\w=-]+/g, '_').slice(0, 40) + e); return p.replace(/[\\:*?"<>|]/g, '_'); } catch (e) { return 'other/' + uri.replace(/[^\w.-]+/g, '_').slice(0, 80); } };
export async function parse(list) {
  const files = await expand(list, (p) => /\.warc(\.gz)?$|\.arc\.gz$/i.test(p));
  const all = [];
  for (const { path, file } of files) { let b = await bytesOf(file); if (b[0] === 0x1f && b[1] === 0x8b) b = gunzipMembers(b); for (const r of readWarc(b)) all.push({ ...r, file: base(path) }); }
  if (!all.length) return null;
  const caps = [];
  for (const r of all) {
    if (r.type === 'response' && /application\/http/.test(r.ctype)) { const x = http(r.block); if (!x) continue; caps.push({ uri: r.uri, date: r.date, status: x.status, mime: x.mime || sniffType(x.body) || '', size: x.body.length, body: x.body, charset: x.charset, file: r.file }); }
    else if (r.type === 'resource') caps.push({ uri: r.uri, date: r.date, status: '', mime: r.ctype.split(';')[0], size: r.block.length, body: r.block, charset: '', file: r.file });
  }
  const seen = new Map(); for (const c of caps) { c.path = pathFor(c.uri, c.mime); const prev = seen.get(c.path); if (!prev || (c.status === 200 && prev.status !== 200)) seen.set(c.path, c); }
  const pages = caps.filter((c) => /html/.test(c.mime) && c.status !== 304).map((c) => { const h = td(c.body, c.charset || 'utf-8'); return { ...c, title: (h.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [, ''])[1].replace(/\s+/g, ' ').trim() || c.uri, text: htmlText(h).replace(/\n{3,}/g, '\n\n').trim().slice(0, 20000) }; });
  return { records: all.length, types: byCount(tally(all, (r) => r.type)), caps, unique: [...seen.values()], pages, hosts: byCount(tally(caps, (c) => { try { return new URL(c.uri).host; } catch (e) { return ''; } })).slice(0, 20), mimes: byCount(tally(caps, (c) => c.mime || '—')).slice(0, 15), statuses: byCount(tally(caps, (c) => String(c.status || '—'))), bytes: caps.reduce((a, c) => a + c.size, 0) };
}
