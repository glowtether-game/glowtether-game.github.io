// Apple icon files (.icns): every image inside – PNG entries as they are, and the older RGB/ARGB entries with their masks
// decoded to PNG. JPEG 2000 entries are listed but not decoded. Builds a Windows .ico from the PNG sizes.
import { bytesOf, base, td, pngRGBA, sniffType } from '../vendor/util.js';
import { zlibSync } from '../vendor/fflate.js';

export const TYPES = { icp4: [16, 1], icp5: [32, 1], icp6: [64, 1], ic07: [128, 1], ic08: [256, 1], ic09: [512, 1], ic10: [512, 2], ic11: [16, 2], ic12: [32, 2], ic13: [128, 2], ic14: [256, 2], ic04: [16, 1], ic05: [32, 1], icsb: [18, 1], icsB: [18, 2], sb24: [24, 1], SB24: [24, 2], is32: [16, 1], il32: [32, 1], ih32: [48, 1], it32: [128, 1] };
const MASK = { is32: 's8mk', il32: 'l8mk', ih32: 'h8mk', it32: 't8mk' };
/** Apple's PackBits for icons: n < 128 -> copy n+1 bytes; n >= 128 -> repeat the next byte n-125 times */
export function unpack(src, n) { const out = new Uint8Array(n); let i = 0, o = 0; while (o < n && i < src.length) { const c = src[i++]; if (c < 128) { for (let k = 0; k <= c && o < n; k++) out[o++] = src[i++]; } else { const v = src[i++]; for (let k = 0; k < c - 125 && o < n; k++) out[o++] = v; } } return out; }
export function readIcns(b) {
  if (td(b.subarray(0, 4)) !== 'icns') return null;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); const entries = {}; const order = []; let p = 8; const total = Math.min(dv.getUint32(4), b.length);
  while (p + 8 <= total) { const t = td(b.subarray(p, p + 4), 'latin1'); const len = dv.getUint32(p + 4); if (len < 8) break; entries[t] = b.subarray(p + 8, p + len); order.push(t); p += len; }
  const images = [];
  for (const t of order) {
    const d = entries[t]; const sz = TYPES[t]; if (!sz) continue; const [pt, scale] = sz; const px = pt * scale;
    const isPng = d[0] === 0x89 && d[1] === 0x50; const isJp2 = d[4] === 0x6a && d[5] === 0x50 && d[6] === 0x20 || (d[0] === 0xff && d[1] === 0x4f);
    if (isPng) { images.push({ type: t, px, label: `${pt}×${pt}${scale > 1 ? '@2x' : ''}`, format: 'PNG', png: d }); continue; }
    if (isJp2) { images.push({ type: t, px, label: `${pt}×${pt}${scale > 1 ? '@2x' : ''}`, format: 'JPEG 2000 (not decoded)', png: null }); continue; }
    const n = px * px; const rgba = new Uint8Array(n * 4);
    if (td(d.subarray(0, 4), 'latin1') === 'ARGB') { const raw = unpack(d.subarray(4), n * 4); for (let i = 0; i < n; i++) { rgba[i * 4 + 3] = raw[i]; rgba[i * 4] = raw[n + i]; rgba[i * 4 + 1] = raw[2 * n + i]; rgba[i * 4 + 2] = raw[3 * n + i]; } }
    else { const src = t === 'it32' ? d.subarray(4) : d; const raw = src.length >= n * 3 ? src : unpack(src, n * 3); const m = entries[MASK[t]]; for (let i = 0; i < n; i++) { rgba[i * 4] = raw[i]; rgba[i * 4 + 1] = raw[n + i]; rgba[i * 4 + 2] = raw[2 * n + i]; rgba[i * 4 + 3] = m && m.length >= n ? m[i] : 255; } }
    images.push({ type: t, px, label: `${pt}×${pt}`, format: 'RGB' + (MASK[t] && entries[MASK[t]] ? ' + mask' : ''), png: pngRGBA(px, px, rgba, zlibSync) });
  }
  images.sort((a, b) => b.px - a.px);
  return { images, types: order };
}
/** Windows .ico with PNG entries (Vista and later read them); one entry per size up to 256 */
export function toIco(images) {
  const pick = new Map(); for (const im of images) if (im.png && im.px <= 256 && !pick.has(im.px)) pick.set(im.px, im);
  const list = [...pick.values()].sort((a, b) => a.px - b.px); const head = 6 + 16 * list.length; let off = head;
  const out = new Uint8Array(head + list.reduce((a, x) => a + x.png.length, 0)); const dv = new DataView(out.buffer);
  dv.setUint16(2, 1, true); dv.setUint16(4, list.length, true);
  list.forEach((im, i) => { const e = 6 + i * 16; out[e] = im.px >= 256 ? 0 : im.px; out[e + 1] = im.px >= 256 ? 0 : im.px; dv.setUint16(e + 4, 1, true); dv.setUint16(e + 6, 32, true); dv.setUint32(e + 8, im.png.length, true); dv.setUint32(e + 12, off, true); out.set(im.png, off); off += im.png.length; });
  return out;
}
export async function parse(list) {
  const out = [];
  for (const { path, file } of list) { if (!/\.icns$/i.test(path)) continue; const r = readIcns(await bytesOf(file)); if (r) out.push({ ...r, file: base(path) }); }
  return out.length ? out : null;
}
