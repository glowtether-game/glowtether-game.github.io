// HAR (HTTP Archive) files saved from the browser's developer tools: log.pages[], log.entries[] with request, response,
// timings and (when saved "with content") the response bodies. Also makes a cleaned copy without cookies and tokens.
import { textOf, expand, base, b64, te, tally, byCount, extOfType } from '../vendor/util.js';

export const SECRET_HEADERS = /^(cookie|set-cookie|authorization|proxy-authorization|x-api-key|x-auth-token|x-csrf-token|x-xsrf-token|x-amz-security-token|x-goog-api-key)$/i;
const SECRET_PARAMS = /^(access_token|id_token|refresh_token|token|code|key|api_key|apikey|signature|sig|password|passwd|secret|client_secret|session|sessionid|auth)$/i;
const kindOf = (mime, url) => { const m = String(mime || '').split(';')[0].toLowerCase(); if (/html/.test(m)) return 'document'; if (/javascript|ecmascript/.test(m)) return 'script'; if (/css/.test(m)) return 'stylesheet'; if (/^image\//.test(m)) return 'image'; if (/font|woff/.test(m) || /\.(woff2?|ttf|otf)(\?|$)/.test(url)) return 'font'; if (/json|xml/.test(m)) return 'data'; if (/^(video|audio)\//.test(m)) return 'media'; return m ? 'other' : 'other'; };
export function readHar(j, name = '') {
  const log = j.log || j; if (!Array.isArray(log.entries)) return null;
  const pages = Object.fromEntries((log.pages || []).map((p) => [p.id, p.title]));
  const t0 = Math.min(...log.entries.map((e) => +new Date(e.startedDateTime)).filter((x) => !isNaN(x)));
  const entries = log.entries.map((e, i) => {
    let url; try { url = new URL(e.request.url); } catch (er) { url = { host: '', pathname: e.request.url, search: '' }; }
    const c = e.response?.content || {}; const mime = c.mimeType || '';
    const body = c.text != null ? (c.encoding === 'base64' ? (() => { try { return b64(c.text); } catch (er) { return null; } })() : te(c.text)) : null;
    return { n: i + 1, file: name, page: pages[e.pageref] || '', start: new Date(e.startedDateTime), at: Math.round(+new Date(e.startedDateTime) - t0), method: e.request.method, status: e.response?.status || 0, statusText: e.response?.statusText || '', url: e.request.url, host: url.host, path: url.pathname + (url.search || ''), mime: mime.split(';')[0], kind: kindOf(mime, e.request.url),
      size: c.size > 0 ? c.size : body ? body.length : 0, sent: e.request.bodySize > 0 ? e.request.bodySize : 0, ms: Math.round(e.time || 0), wait: Math.round(e.timings?.wait || 0), ip: e.serverIPAddress || '', body, reqHeaders: e.request.headers || [], resHeaders: e.response?.headers || [], post: e.request.postData?.text || '',
      secrets: [...(e.request.headers || []), ...(e.response?.headers || [])].filter((h) => SECRET_HEADERS.test(h.name)).length + (e.request.cookies || []).length + (e.response?.cookies || []).length };
  });
  return { name, entries, creator: log.creator ? `${log.creator.name} ${log.creator.version || ''}`.trim() : '' };
}
/** copy of the HAR without cookies, auth headers and token-like query values (keeps everything else) */
export function cleanHar(j, keep = Infinity) {
  const c = JSON.parse(JSON.stringify(j)); const log = c.log || c; log.entries = log.entries.slice(0, keep); let removed = 0;
  const scrubUrl = (u) => { try { const x = new URL(u); let ch = false; for (const k of [...x.searchParams.keys()]) if (SECRET_PARAMS.test(k)) { x.searchParams.set(k, 'REDACTED'); ch = true; removed++; } return ch ? x.toString() : u; } catch (e) { return u; } };
  for (const e of log.entries) {
    for (const part of [e.request, e.response]) { if (!part) continue; const before = (part.headers || []).length; part.headers = (part.headers || []).filter((h) => !SECRET_HEADERS.test(h.name)); removed += before - part.headers.length; removed += (part.cookies || []).length; part.cookies = []; }
    e.request.url = scrubUrl(e.request.url); for (const q of e.request.queryString || []) if (SECRET_PARAMS.test(q.name)) { q.value = 'REDACTED'; removed++; }
    if (e.request.postData?.params) for (const p of e.request.postData.params) if (SECRET_PARAMS.test(p.name)) { p.value = 'REDACTED'; removed++; }
    if (e.request.postData?.text && /^\s*[{[]/.test(e.request.postData.text)) e.request.postData.text = e.request.postData.text.replace(/("(?:access_token|id_token|refresh_token|password|client_secret|token|secret)"\s*:\s*)"[^"]*"/gi, (m, k) => { removed++; return k + '"REDACTED"'; });
  }
  return { har: c, removed };
}
export async function parse(list) {
  const files = await expand(list, (p) => /\.(har|json)$/i.test(p));
  const hars = [];
  for (const { path, file } of files) { try { let t = (await textOf(file)).replace(/^\ufeff/, '').trim(); const jp = t.match(/^[\w.$]+\(\s*([\s\S]*?)\s*\)\s*;?$/); if (jp) t = jp[1]; const j = JSON.parse(t); const r = readHar(j, base(path)); if (r) hars.push({ ...r, raw: j }); } catch (e) {} }
  if (!hars.length) return null;
  const entries = hars.flatMap((h) => h.entries);
  const errors = entries.filter((e) => e.status >= 400 || e.status === 0);
  return { hars, entries, errors, bytes: entries.reduce((a, e) => a + e.size, 0), hosts: byCount(tally(entries, (e) => e.host, (e) => 1)).slice(0, 20), kinds: byCount(tally(entries, (e) => e.kind)), slow: [...entries].sort((a, b) => b.ms - a.ms).slice(0, 15).map((e) => [e.method + ' ' + e.path.slice(0, 60), e.ms]), heavy: [...entries].sort((a, b) => b.size - a.size).slice(0, 15).map((e) => [e.path.slice(0, 60), e.size]), secrets: entries.reduce((a, e) => a + e.secrets, 0), bodies: entries.filter((e) => e.body && e.body.length), ext: (e) => extOfType(e.mime) || (e.path.match(/\.([a-z0-9]{2,5})(\?|$)/i) || [, 'bin'])[1] };
}
