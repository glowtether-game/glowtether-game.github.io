// Onepeek: reads OneNote files in a worker so the window stays responsive. Nothing leaves this PC.
import { convertOneNote } from './onecore.js';

let mod = null;
self.onmessage = async (e) => {
  const { wasmUrl, files } = e.data;
  try {
    if (!mod) { const r = await fetch(wasmUrl); mod = await WebAssembly.compile(await r.arrayBuffer()); }
    const list = [];
    for (const f of files) list.push({ name: f.name, data: new Uint8Array(await f.file.arrayBuffer()) });
    const res = await convertOneNote(mod, list, (done, total, label) => self.postMessage({ progress: { done, total, label } }));
    const out = [...res.files];
    self.postMessage({ done: { ...res, files: out } }, out.map(([, u]) => u.buffer));
  } catch (err) { self.postMessage({ error: String((err && err.message) || err) }); }
};
