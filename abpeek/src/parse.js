// Android backup files (.ab, from "adb backup"): text header (ANDROID BACKUP, version, compressed, encryption), then
// optional AES-256 encryption (PBKDF2 with the backup password), zlib compression and a tar archive of apps/<package>/…
import { bytesOf, td, untar, unzlib, sniffType, tally, byCount } from '../vendor/util.js';

const hex = (s) => new Uint8Array(s.match(/../g).map((h) => parseInt(h, 16)));
export function header(b) {
  const lines = []; let p = 0;
  while (lines.length < 9 && p < b.length) { const e = b.indexOf(10, p); if (e < 0) break; lines.push(td(b.subarray(p, e))); p = e + 1; if (lines.length === 4 && lines[3] === 'none') break; }
  if (lines[0] !== 'ANDROID BACKUP') return null;
  return { version: +lines[1], compressed: lines[2] === '1', encryption: lines[3], salt: lines[4], ckSalt: lines[5], rounds: +lines[6], iv: lines[7], blob: lines[8], body: p };
}
/** Android turns the password's chars into bytes before PBKDF2 (UTF-8 for version ≥ 2 checksum, raw chars before) – the user key only needs the password bytes */
async function pbkdf2(pw, salt, rounds, crypto) { const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveBits']); return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-1', salt, iterations: rounds }, k, 256)); }
async function aes(key, iv, data, crypto) { const k = await crypto.subtle.importKey('raw', key, 'AES-CBC', false, ['decrypt']); return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CBC', iv }, k, data)); }
export async function decrypt(b, h, password, crypto = globalThis.crypto) {
  const userKey = await pbkdf2(password, hex(h.salt), h.rounds, crypto);
  let mk; try { mk = await aes(userKey, hex(h.iv), hex(h.blob), crypto); } catch (e) { const er = new Error('password'); er.userMessage = 'The password is not right for this backup.'; throw er; }
  // master key blob: [ivLen][iv][keyLen][key][ckLen][checksum]
  let p = 0; const ivLen = mk[p++]; const iv = mk.subarray(p, p + ivLen); p += ivLen; const kLen = mk[p++]; const key = mk.subarray(p, p + kLen);
  return aes(key, iv, b.subarray(h.body), crypto);
}
export async function readAb(b, { password = null, crypto } = {}) {
  const h = header(b); if (!h) return null;
  if (h.encryption !== 'none' && password == null) return { needPassword: true, header: h };
  let data = h.encryption === 'none' ? b.subarray(h.body) : await decrypt(b, h, password, crypto);
  if (h.compressed) data = unzlib(data);
  const entries = untar(data).map((e) => ({ name: e.path, size: e.data.length, data: e.data, date: e.mtime, type: sniffType(e.data) || (/\.xml$/i.test(e.path) ? 'text/xml' : /\.(db|sqlite)$/i.test(e.path) ? 'application/vnd.sqlite3' : '') }));
  const pkg = (n) => (n.match(/^apps\/([^/]+)/) || [, '(shared)'])[1];
  return { header: h, entries, apps: byCount(tally(entries, (e) => pkg(e.name), (e) => e.size)).map(([k, v]) => [k, v]), files: entries.length, bytes: entries.reduce((a, e) => a + e.size, 0), kinds: byCount(tally(entries, (e) => (e.name.match(/^apps\/[^/]+\/([a-z_]+)\//) || [, 'other'])[1])) };
}
export const AREA = { a: 'app package (APK)', f: 'files', db: 'databases', sp: 'settings (shared prefs)', r: 'app data', c: 'cache', ef: 'external files', obb: 'expansion files', _manifest: 'backup manifest', k: 'key-value data' };
export async function parse(list, opts = {}) {
  for (const { path, file } of list) { if (!/\.ab$/i.test(path)) continue; const r = await readAb(await bytesOf(file), opts); if (r) return { ...r, file: path.split('/').pop() }; }
  return null;
}
