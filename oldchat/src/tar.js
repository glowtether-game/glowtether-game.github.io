// Reads the file list of a .tar (ustar / pax / GNU long names) without loading it: each entry is a slice of the file.
const dec = new TextDecoder();
const str = (u, a, n) => { let e = a; while (e < a + n && u[e]) e++; return dec.decode(u.subarray(a, e)); };
const oct = (u, a, n) => { if (u[a] & 0x80) { let v = 0; for (let i = a + 1; i < a + n; i++) v = v * 256 + u[i]; return v; } return parseInt(str(u, a, n).trim() || '0', 8) || 0; };

/** blob: a File/Blob. Returns [{ path, size, blob }] for regular files. */
export async function listTar(blob) {
  const out = []; let pos = 0, longName = null, paxPath = null;
  while (pos + 512 <= blob.size) {
    const h = new Uint8Array(await blob.slice(pos, pos + 512).arrayBuffer());
    if (h.every((b) => b === 0)) break;
    const size = oct(h, 124, 12), type = String.fromCharCode(h[156] || 48);
    let name = str(h, 0, 100);
    const magic = str(h, 257, 6);
    if (magic.startsWith('ustar')) { const pre = str(h, 345, 155); if (pre) name = pre + '/' + name; }
    const dataAt = pos + 512;
    if (type === 'L') longName = str(new Uint8Array(await blob.slice(dataAt, dataAt + size).arrayBuffer()), 0, size);
    else if (type === 'x') { const txt = dec.decode(await blob.slice(dataAt, dataAt + size).arrayBuffer()); const m = txt.match(/\d+ path=([^\n]*)\n/); if (m) paxPath = m[1]; }
    else if (type === '0' || type === '\0' || type === '7') { const path = paxPath || longName || name; out.push({ path: path.replace(/^\.\//, ''), size, blob: blob.slice(dataAt, dataAt + size) }); paxPath = longName = null; }
    else { paxPath = longName = null; }
    pos = dataAt + Math.ceil(size / 512) * 512;
  }
  return out;
}
