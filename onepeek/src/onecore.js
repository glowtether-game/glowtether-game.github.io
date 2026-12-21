// Onepeek: runs the OneNote reader (onenote_parser + one2html, compiled to WebAssembly) on files in memory.
// The files are split into units (each .onepkg, each notebook folder with its .onetoc2, each loose .one) and every
// unit gets a fresh WebAssembly instance: a file the reader cannot handle only loses its own unit, and memory is freed.
// Result: { notebooks, sections: [{ name, group, file, color, pages: [{ title, level, path, created, updated, author }] }],
//           errors: [{ file, error }], files: Map(path -> Uint8Array) }
const enc = new TextEncoder();
const dec = new TextDecoder();

export const ONENOTE_EXT = /\.(one|onepkg|onetoc2)$/i;
const norm = (p) => '/' + p.replace(/\\/g, '/').split('/').filter((x) => x && x !== '.').join('/');
const dirOf = (p) => p.slice(0, p.lastIndexOf('/')) || '/';
const under = (p, d) => d === '/' || p.startsWith(d + '/');

/** Split the chosen files into units that are read on their own. files: [{ name (relative path), data }] */
export function units(files) {
  const all = files.filter((f) => ONENOTE_EXT.test(f.name)).map((f) => ({ ...f, name: norm(f.name) }));
  const out = [];
  for (const f of all) if (/\.onepkg$/i.test(f.name)) out.push({ label: f.name.split('/').pop(), files: [f] });
  // a notebook folder: its shallowest .onetoc2 (section groups have their own .onetoc2 inside)
  const tocs = all.filter((f) => /\.onetoc2$/i.test(f.name)).sort((a, b) => a.name.split('/').length - b.name.split('/').length);
  const roots = [];
  for (const t of tocs) { const d = dirOf(t.name); if (!roots.some((r) => under(d, r) || d === r)) roots.push(d); }
  for (const d of roots) {
    const fs = all.filter((f) => !/\.onepkg$/i.test(f.name) && under(f.name, d));
    if (fs.some((f) => /\.one$/i.test(f.name))) out.push({ label: d === '/' ? 'Notebook' : d.split('/').pop(), files: fs });
  }
  for (const f of all) {
    if (!/\.one$/i.test(f.name) || roots.some((d) => under(f.name, d))) continue;
    if (f.name.split('/').includes('OneNote_RecycleBin')) continue;
    out.push({ label: f.name.split('/').pop(), files: [f] });
  }
  return out;
}

async function runUnit(mod, files) {
  const inst = await WebAssembly.instantiate(mod, {});
  const x = inst.exports;
  const put = (bytes) => { const p = x.op_alloc(bytes.length || 1); new Uint8Array(x.memory.buffer, p, bytes.length).set(bytes); return p; };
  for (const f of files) {
    const name = enc.encode(f.name);
    const data = f.data instanceof Uint8Array ? f.data : new Uint8Array(f.data);
    const np = put(name), dp = put(data);
    x.op_add_input(np, name.length, dp, data.length);
    x.op_free(np, name.length || 1); x.op_free(dp, data.length || 1);
  }
  const n = x.op_convert();
  x.op_drop_inputs();
  const sum = JSON.parse(dec.decode(new Uint8Array(x.memory.buffer, x.op_result_ptr(), n)));
  const out = new Map();
  for (const f of sum.files) out.set(f.path, new Uint8Array(x.memory.buffer, x.op_out_ptr(f.i), x.op_out_len(f.i)).slice());
  sum.files = out;
  return sum;
}

/** Read every unit. `wasm`: WebAssembly.Module or its bytes. onProgress(done, total, label) is optional. */
export async function convertOneNote(wasm, files, onProgress) {
  const mod = wasm instanceof WebAssembly.Module ? wasm : await WebAssembly.compile(wasm);
  const us = units(files);
  const res = { notebooks: [], sections: [], errors: [], files: new Map(), units: us.length };
  for (let k = 0; k < us.length; k++) {
    const u = us[k];
    if (onProgress) onProgress(k, us.length, u.label);
    let r;
    try { r = await runUnit(mod, u.files); }
    catch (e) { res.errors.push({ file: u.label, error: 'crashed', detail: String(e && e.message || e) }); continue; }
    const pre = `/u${k}`;
    res.notebooks.push(...r.notebooks);
    for (const s of r.sections) res.sections.push({ ...s, pages: s.pages.map((p) => ({ ...p, path: pre + p.path })) });
    res.errors.push(...r.errors);
    for (const [p, d] of r.files) res.files.set(pre + p, d);
  }
  if (onProgress) onProgress(us.length, us.length, '');
  return res;
}
