// Safari web archives (.webarchive, a binary plist): main page, subresources (pictures, styles, scripts) and frames.
// Rebuilds one self-contained HTML page with the pictures and styles inlined, and lists every resource.
import { bytesOf, expand, base, plist, td, toB64, sniffType, tally, byCount } from '../vendor/util.js';

const res = (r) => ({ url: r.WebResourceURL || '', mime: r.WebResourceMIMEType || sniffType(r.WebResourceData || new Uint8Array()) || '', enc: r.WebResourceTextEncodingName || 'utf-8', data: r.WebResourceData instanceof Uint8Array ? r.WebResourceData : new Uint8Array(), frame: r.WebResourceFrameName || '' });
export function readArchive(v) {
  if (!v || !v.WebMainResource) return null;
  const main = res(v.WebMainResource); const subs = (v.WebSubresources || []).map(res); const frames = (v.WebSubframeArchives || []).map(readArchive).filter(Boolean);
  return { main, subs, frames };
}
const enc = (e) => { e = String(e || 'utf-8').toLowerCase(); try { new TextDecoder(e); return e; } catch (er) { return 'utf-8'; } };
/** one HTML file: url(...) and src/href pointing at archived resources become data: URIs; scripts are left out */
export function selfContained(a) {
  const all = [...a.subs, ...a.frames.flatMap((f) => [f.main, ...f.subs])]; const map = new Map(all.map((r) => [r.url, r]));
  const dataUri = (r) => `data:${r.mime || 'application/octet-stream'};base64,${toB64(r.data)}`;
  const abs = (u, baseUrl) => { try { return new URL(u.replace(/&amp;/g, '&'), baseUrl).href; } catch (e) { return u; } };
  const cssFix = (css, baseUrl) => css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/g, (m, q, u) => { const r = map.get(abs(u, baseUrl)); return r ? `url("${dataUri(r)}")` : m; });
  let html = td(a.main.data, enc(a.main.enc));
  html = html.replace(/<script\b[\s\S]*?<\/script>/gi, '').replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, '');
  html = html.replace(/<link\b[^>]*rel=["']?stylesheet["']?[^>]*>/gi, (tag) => { const h = (tag.match(/href=["']([^"']+)["']/i) || [])[1]; const r = h && map.get(abs(h, a.main.url)); return r ? `<style>${cssFix(td(r.data, enc(r.enc)), r.url)}</style>` : tag; });
  html = html.replace(/\s(src|poster)=(["'])([^"']+)\2/gi, (m, at, q, u) => { const r = map.get(abs(u, a.main.url)); return r ? ` ${at}="${dataUri(r)}"` : m; });
  html = html.replace(/\ssrcset=(["'])[^"']*\1/gi, '');
  html = html.replace(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi, (m, at, css) => `<style${at}>${cssFix(css, a.main.url)}</style>`);
  if (!/<base\s/i.test(html)) html = html.replace(/<head[^>]*>/i, (h) => `${h}<base href="${a.main.url.replace(/"/g, '&quot;')}">`);
  return html;
}
const fileName = (r, i) => { let n; try { const u = new URL(r.url); n = (u.host + u.pathname).replace(/\/$/, '/index'); } catch (e) { n = `resource-${i}`; } if (!/\.[a-z0-9]{2,5}$/i.test(n)) n += '.' + ({ 'text/html': 'html', 'text/css': 'css', 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'application/javascript': 'js', 'text/javascript': 'js', 'font/woff2': 'woff2' }[r.mime] || 'bin'); return n.replace(/[\\:*?"<>|]/g, '_'); };
export async function parse(list) {
  const files = await expand(list, (p) => /\.webarchive$/i.test(p));
  const out = [];
  for (const { path, file } of files) {
    let v; try { v = plist(await bytesOf(file)); } catch (e) { continue; } const a = readArchive(v); if (!a) continue;
    const title = (td(a.main.data, enc(a.main.enc)).match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [, ''])[1].replace(/\s+/g, ' ').trim();
    const resources = [a.main, ...a.subs, ...a.frames.flatMap((f) => [f.main, ...f.subs])].map((r, i) => ({ name: fileName(r, i), size: r.data.length, type: r.mime, data: r.data, url: r.url }));
    out.push({ file: base(path), title: title || base(path), url: a.main.url, archive: a, resources, html: selfContained(a), kinds: byCount(tally(resources, (r) => r.type.split('/')[0] || 'other')), bytes: resources.reduce((s, r) => s + r.size, 0), frames: a.frames.length });
  }
  return out.length ? out : null;
}
