// Reads single files out of a big zip without loading the whole zip: the list comes from the central directory,
// each file is read with Blob.slice when it is needed. Zip64 (archives over 4 GB) is handled. No DOM: tested in Node.
// inflate = fflate's inflateSync (raw deflate).

const u16 = (d, o) => d.getUint16(o, true), u32 = (d, o) => d.getUint32(o, true);
const u64 = (d, o) => u32(d, o) + u32(d, o + 4) * 4294967296;

export async function openZip(blob, inflate) {
  const size = blob.size;
  const tailLen = Math.min(size, 65557 + 20);
  const tail = new Uint8Array(await blob.slice(size - tailLen).arrayBuffer());
  const td = new DataView(tail.buffer);
  let e = -1;
  for (let i = tail.length - 22; i >= 0; i--) if (u32(td, i) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('not a zip file');
  let count = u16(td, e + 10), cdSize = u32(td, e + 12), cdOff = u32(td, e + 16);
  if ((cdOff === 0xffffffff || count === 0xffff || cdSize === 0xffffffff) && e >= 20 && u32(td, e - 20) === 0x07064b50) {
    const z64 = u64(td, e - 20 + 8);
    const z = new DataView(await blob.slice(z64, z64 + 56).arrayBuffer());
    if (u32(z, 0) === 0x06064b50) { count = u64(z, 32); cdSize = u64(z, 40); cdOff = u64(z, 48); }
  }
  const cd = new Uint8Array(await blob.slice(cdOff, cdOff + cdSize).arrayBuffer()); const dv = new DataView(cd.buffer);
  const utf8 = new TextDecoder('utf-8'); const entries = new Map();
  let p = 0;
  for (let k = 0; k < count && p + 46 <= cd.length; k++) {
    if (u32(dv, p) !== 0x02014b50) break;
    const method = u16(dv, p + 10); let csize = u32(dv, p + 20), usize = u32(dv, p + 24);
    const nl = u16(dv, p + 28), xl = u16(dv, p + 30), cl = u16(dv, p + 32); let off = u32(dv, p + 42);
    const name = utf8.decode(cd.subarray(p + 46, p + 46 + nl));
    let x = p + 46 + nl; const xe = x + xl;
    while (x + 4 <= xe) {
      const id = u16(dv, x), len = u16(dv, x + 2);
      if (id === 1) { let q = x + 4; if (usize === 0xffffffff) { usize = u64(dv, q); q += 8; } if (csize === 0xffffffff) { csize = u64(dv, q); q += 8; } if (off === 0xffffffff) { off = u64(dv, q); } }
      x += 4 + len;
    }
    if (!name.endsWith('/')) entries.set(name, { name, method, csize, size: usize, offset: off });
    p = xe + cl;
  }
  async function read(name) {
    const en = typeof name === 'string' ? entries.get(name) : name;
    if (!en) throw new Error('missing ' + name);
    const h = new DataView(await blob.slice(en.offset, en.offset + 30).arrayBuffer());
    if (u32(h, 0) !== 0x04034b50) throw new Error('bad zip entry ' + en.name);
    const start = en.offset + 30 + u16(h, 26) + u16(h, 28);
    const data = new Uint8Array(await blob.slice(start, start + en.csize).arrayBuffer());
    if (en.method === 0) return data;
    if (en.method === 8) return inflate(data, { out: new Uint8Array(en.size) });
    throw new Error('unsupported zip compression ' + en.method);
  }
  return { entries, read, names: () => [...entries.keys()] };
}

/** One "files" view over several zips and loose files: name -> { read(), size }. Paths inside zips keep their zip-internal names. */
export async function fileSet(list, inflate) {
  const map = new Map(); const zips = [];
  for (const { file, path } of list) {
    if (/\.zip$/i.test(path)) {
      const z = await openZip(file, inflate); zips.push(z);
      for (const en of z.entries.values()) if (!map.has(en.name)) map.set(en.name, { size: en.size, read: () => z.read(en) });
    } else map.set(path, { size: file.size, read: async () => new Uint8Array(await file.arrayBuffer()) });
  }
  return map;
}
