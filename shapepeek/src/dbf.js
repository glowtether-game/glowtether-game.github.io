// dBase III / IV / 5, FoxPro and Visual FoxPro tables (.dbf) with memo files (.dbt, .fpt) and code pages.
import { td } from '../vendor/util.js';

/** language driver id (byte 29) -> text encoding */
export const LDID = { 0x01: 'ibm437', 0x02: 'ibm850', 0x03: 'windows-1252', 0x57: 'windows-1252', 0x58: 'windows-1252', 0x59: 'windows-1252', 0x64: 'ibm852', 0x65: 'ibm866', 0x66: 'ibm865', 0x26: 'ibm866', 0x7b: 'shift_jis', 0x13: 'shift_jis', 0x4d: 'gbk', 0x4e: 'euc-kr', 0x4f: 'big5', 0x7a: 'gbk', 0x79: 'euc-kr', 0x78: 'big5', 0x7c: 'windows-874', 0xc8: 'windows-1250', 0xc9: 'windows-1251', 0xca: 'windows-1254', 0xcb: 'windows-1253', 0xcc: 'windows-1257', 0x7d: 'windows-1255', 0x7e: 'windows-1256' };
const ENC_OK = (e) => { try { new TextDecoder(e); return e; } catch (er) { return 'windows-1252'; } };
/** .cpg (shapefile code page) text -> encoding */
export function cpg(s) { s = String(s || '').trim().toLowerCase(); if (!s) return null; if (/utf-?8/.test(s)) return 'utf-8'; const m = s.match(/(\d{3,4})/); if (!m) return ENC_OK(s); const n = +m[1]; return ENC_OK({ 932: 'shift_jis', 936: 'gbk', 949: 'euc-kr', 950: 'big5', 866: 'ibm866', 437: 'ibm437', 850: 'ibm850' }[n] || (n >= 1250 && n <= 1258 ? 'windows-' + n : 'windows-1252')); }
export function readDbf(b, { memo = null, encoding = null, keepDeleted = false } = {}) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); const ver = b[0];
  if (![0x02, 0x03, 0x04, 0x05, 0x30, 0x31, 0x32, 0x43, 0x63, 0x83, 0x8b, 0x8e, 0xcb, 0xf5, 0xfb].includes(ver)) return null;
  const n = dv.getUint32(4, true), hlen = dv.getUint16(8, true), rlen = dv.getUint16(10, true);
  const enc = encoding || ENC_OK(LDID[b[29]] || 'windows-1252');
  const fields = []; let off = 1;
  for (let p = 32; p + 32 <= hlen && b[p] !== 0x0d; p += 32) { const name = td(b.subarray(p, p + 11), enc).replace(/\0[\s\S]*$/, '').trim(); const type = String.fromCharCode(b[p + 11]); const len = b[p + 16], dec = b[p + 17]; fields.push({ name, type, len: type === 'C' ? len + (dec << 8) * 0 : len, dec, off }); off += len; }
  const memoBlock = memo ? (memo.fpt ? new DataView(memo.data.buffer, memo.data.byteOffset).getUint16(6, false) || 512 : 512) : 512;
  const readMemo = (blk) => { if (!memo || !blk) return ''; const m = memo.data; const at = blk * memoBlock; if (at >= m.length) return ''; if (memo.fpt) { const mv = new DataView(m.buffer, m.byteOffset); const len = mv.getUint32(at + 4, false); return td(m.subarray(at + 8, at + 8 + len), enc); } if (m[at] === 0xff && m[at + 1] === 0xff && m[at + 2] === 0x08) { const len = new DataView(m.buffer, m.byteOffset).getUint32(at + 4, true); return td(m.subarray(at + 8, at + len), enc); } let e = at; while (e < m.length && m[e] !== 0x1a) e++; return td(m.subarray(at, e), enc).replace(/\r?\n$/, ''); };
  const rows = []; let deleted = 0;
  for (let i = 0; i < n; i++) {
    const p = hlen + i * rlen; if (p + rlen > b.length) break; const del = b[p] === 0x2a; if (del) deleted++; if (del && !keepDeleted) continue;
    const row = {}; if (keepDeleted) row._deleted = del ? '*' : '';
    for (const f of fields) {
      const raw = b.subarray(p + f.off, p + f.off + f.len); const s = () => td(raw, enc).replace(/\0+$/, '').trim(); let v;
      switch (f.type) {
        case 'C': v = td(raw, enc).replace(/[\0 ]+$/, ''); break;
        case 'N': case 'F': { const x = s(); v = x === '' || /^\*+$/.test(x) ? null : Number(x); break; }
        case 'D': { const x = s(); v = /^\d{8}$/.test(x) ? `${x.slice(0, 4)}-${x.slice(4, 6)}-${x.slice(6)}` : ''; break; }
        case 'L': { const x = s().toUpperCase(); v = 'TY'.includes(x) && x ? true : 'FN'.includes(x) && x ? false : null; break; }
        case 'I': v = new DataView(raw.buffer, raw.byteOffset).getInt32(0, true); break;
        case 'B': v = f.len === 8 && ver >= 0x30 ? new DataView(raw.buffer, raw.byteOffset).getFloat64(0, true) : readMemo(+s() || 0); break;
        case 'O': v = new DataView(raw.buffer, raw.byteOffset).getFloat64(0, true); break;
        case 'Y': v = Number(new DataView(raw.buffer, raw.byteOffset).getBigInt64(0, true)) / 10000; break;
        case 'T': case '@': { const rv = new DataView(raw.buffer, raw.byteOffset); const jd = rv.getInt32(0, true), ms = rv.getInt32(4, true); v = jd ? new Date((jd - 2440588) * 86400000 + ms).toISOString().replace('T', ' ').slice(0, 19) : ''; break; }
        case 'M': case 'G': case 'P': v = f.len === 4 ? readMemo(new DataView(raw.buffer, raw.byteOffset).getUint32(0, true)) : readMemo(+s() || 0); break;
        default: v = s();
      }
      row[f.name] = v;
    }
    rows.push(row);
  }
  return { version: ver, encoding: enc, fields, rows, total: n, deleted, updated: `${1900 + b[1]}-${String(b[2]).padStart(2, '0')}-${String(b[3]).padStart(2, '0')}` };
}
