// vCard files (.vcf, versions 2.1, 3.0 and 4.0 – one or many contacts per file): names, phones, emails, addresses, company,
// birthday, notes and photos; quoted-printable and character sets of old phones. Finds duplicates; writes Outlook / Google CSV.
import { bytesOf, expand, base, td, b64, sniffType, toCsv, tally, byCount } from '../vendor/util.js';

const unesc = (s) => s.replace(/\\n/gi, '\n').replace(/\\([,;:\\])/g, '$1');
const splitUnesc = (s, sep) => { const out = []; let cur = ''; for (let i = 0; i < s.length; i++) { if (s[i] === '\\' && i + 1 < s.length) { cur += s[i] + s[i + 1]; i++; } else if (s[i] === sep) { out.push(cur); cur = ''; } else cur += s[i]; } out.push(cur); return out.map(unesc); };
function qp(s, cs) { const bytes = []; s = s.replace(/=\r?\n/g, ''); for (let i = 0; i < s.length; i++) { if (s[i] === '=' && /^[0-9A-F]{2}$/i.test(s.substr(i + 1, 2))) { bytes.push(parseInt(s.substr(i + 1, 2), 16)); i += 2; } else bytes.push(s.charCodeAt(i) & 255); } return td(new Uint8Array(bytes), cs || 'utf-8'); }
export function readVcf(bytes) {
  let raw = td(bytes, 'utf-8'); if (raw.includes('\ufffd')) { const sj = td(bytes, 'shift_jis'); if (!sj.includes('\ufffd')) raw = sj; }
  // unfold: lines starting with space/tab continue; quoted-printable soft breaks end with '='
  const lines = []; for (const l of raw.split(/\r?\n/)) { if (/^[ \t]/.test(l) && lines.length) lines[lines.length - 1] += l.slice(1); else if (lines.length && /QUOTED-PRINTABLE/i.test(lines[lines.length - 1].split(':')[0]) && /=$/.test(lines[lines.length - 1])) lines[lines.length - 1] = lines[lines.length - 1].slice(0, -1) + l; else lines.push(l); }
  const cards = []; let c = null;
  for (const line of lines) {
    if (/^BEGIN:VCARD/i.test(line)) { c = { props: [], version: '' }; continue; }
    if (/^END:VCARD/i.test(line)) { if (c) cards.push(c); c = null; continue; }
    if (!c) continue; const ci = line.indexOf(':'); if (ci < 0) continue;
    const head = line.slice(0, ci); let val = line.slice(ci + 1); const parts = head.split(';'); const name = parts[0].replace(/^item\d+\./i, '').toUpperCase(); const params = {};
    for (const p of parts.slice(1)) { const [k, v] = p.includes('=') ? p.split('=') : ['TYPE', p]; params[k.toUpperCase()] = ((params[k.toUpperCase()] ? params[k.toUpperCase()] + ',' : '') + (v || '').replace(/"/g, '')).toUpperCase(); }
    if (/QUOTED-PRINTABLE/i.test(params.ENCODING || '')) val = qp(val, (params.CHARSET || 'utf-8').toLowerCase());
    if (name === 'VERSION') c.version = val; c.props.push({ name, params, val });
  }
  return cards.map(toContact);
}
function toContact(c) {
  const get = (n) => c.props.filter((p) => p.name === n); const one = (n) => (get(n)[0] ? unesc(get(n)[0].val) : '');
  const n = get('N')[0] ? splitUnesc(get('N')[0].val, ';') : []; const type = (p) => (p.params.TYPE || '').toLowerCase().split(',').filter((x) => x && !['pref', 'voice', 'internet', 'x400'].includes(x)).join(' ');
  const adr = get('ADR').map((p) => { const a = splitUnesc(p.val, ';'); return { type: type(p), street: [a[1], a[2]].filter(Boolean).join(' '), city: a[3] || '', region: a[4] || '', zip: a[5] || '', country: a[6] || '' }; });
  let photo = null; const ph = get('PHOTO')[0];
  if (ph) { try { let d = null; if (/^data:/.test(ph.val)) d = b64(ph.val.split(',')[1]); else if (/B|BASE64/.test(ph.params.ENCODING || '')) d = b64(ph.val.replace(/\s+/g, '')); if (d) photo = { data: d, type: sniffType(d) || 'image/jpeg' }; } catch (e) {} }
  const fn = one('FN') || [n[3], n[1], n[2], n[0], n[4]].filter(Boolean).join(' ').trim();
  return { fn: fn || one('ORG').split(';')[0] || get('EMAIL')[0]?.val || get('TEL')[0]?.val || '(no name)', family: n[0] || '', given: n[1] || '', middle: n[2] || '', prefix: n[3] || '', suffix: n[4] || '', org: one('ORG').split(';').filter(Boolean).join(' · '), title: one('TITLE'), tels: get('TEL').map((p) => ({ type: type(p), val: p.val.replace(/^tel:/, '') })), emails: get('EMAIL').map((p) => ({ type: type(p), val: p.val })), adr, url: one('URL'), bday: one('BDAY'), note: one('NOTE'), cats: one('CATEGORIES'), photo, version: c.version, nick: one('NICKNAME') };
}
const digits = (s) => String(s).replace(/\D/g, '').slice(-9);
export function duplicates(cs) { const groups = new Map(); cs.forEach((c, i) => { const keys = [c.fn.toLowerCase().replace(/\s+/g, ' ').trim(), ...c.emails.map((e) => e.val.toLowerCase()), ...c.tels.map((t) => digits(t.val)).filter((d) => d.length >= 7)]; for (const k of keys) { if (!k || k === '(no name)') continue; (groups.get(k) || groups.set(k, new Set()).get(k)).add(i); } }); const seen = new Set(); const out = []; for (const [k, set] of groups) { if (set.size < 2) continue; const key = [...set].sort().join(','); if (seen.has(key)) continue; seen.add(key); out.push({ key: k, idx: [...set] }); } return out; }
export function outlookCsv(cs) { return toCsv([['First Name', 'Middle Name', 'Last Name', 'Title', 'Suffix', 'Company', 'Job Title', 'E-mail Address', 'E-mail 2 Address', 'Mobile Phone', 'Business Phone', 'Home Phone', 'Home Street', 'Home City', 'Home State', 'Home Postal Code', 'Home Country/Region', 'Birthday', 'Web Page', 'Notes'], ...cs.map((c) => { const tel = (re) => (c.tels.find((t) => re.test(t.type)) || {}).val || ''; const a = c.adr[0] || {}; return [c.given, c.middle, c.family || (c.given ? '' : c.fn), c.prefix, c.suffix, c.org, c.title, c.emails[0]?.val || '', c.emails[1]?.val || '', tel(/cell|mobile/) || (c.tels[0]?.val || ''), tel(/work/), tel(/home/), a.street || '', a.city || '', a.region || '', a.zip || '', a.country || '', c.bday, c.url, c.note]; })]); }
export function googleCsv(cs) { return toCsv([['Name', 'Given Name', 'Family Name', 'Nickname', 'Birthday', 'Notes', 'E-mail 1 - Type', 'E-mail 1 - Value', 'E-mail 2 - Type', 'E-mail 2 - Value', 'Phone 1 - Type', 'Phone 1 - Value', 'Phone 2 - Type', 'Phone 2 - Value', 'Address 1 - Type', 'Address 1 - Formatted', 'Organization 1 - Name', 'Organization 1 - Title', 'Website 1 - Value'], ...cs.map((c) => [c.fn, c.given, c.family, c.nick, c.bday, c.note, c.emails[0]?.type || '', c.emails[0]?.val || '', c.emails[1]?.type || '', c.emails[1]?.val || '', c.tels[0]?.type || '', c.tels[0]?.val || '', c.tels[1]?.type || '', c.tels[1]?.val || '', c.adr[0]?.type || '', c.adr[0] ? [c.adr[0].street, c.adr[0].city, c.adr[0].region, c.adr[0].zip, c.adr[0].country].filter(Boolean).join(', ') : '', c.org, c.title, c.url])]); }
const vesc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');
export function toVcard(c) { return ['BEGIN:VCARD', 'VERSION:3.0', `FN:${vesc(c.fn)}`, `N:${[c.family, c.given, c.middle, c.prefix, c.suffix].map(vesc).join(';')}`, c.org && `ORG:${vesc(c.org)}`, c.title && `TITLE:${vesc(c.title)}`, ...c.tels.map((t) => `TEL${t.type ? ';TYPE=' + t.type.toUpperCase().replace(/ /g, ',') : ''}:${t.val}`), ...c.emails.map((e) => `EMAIL${e.type ? ';TYPE=' + e.type.toUpperCase().replace(/ /g, ',') : ''}:${e.val}`), ...c.adr.map((a) => `ADR${a.type ? ';TYPE=' + a.type.toUpperCase() : ''}:;;${[a.street, a.city, a.region, a.zip, a.country].map(vesc).join(';')}`), c.bday && `BDAY:${c.bday}`, c.url && `URL:${c.url}`, c.note && `NOTE:${vesc(c.note)}`, 'END:VCARD'].filter(Boolean).join('\r\n') + '\r\n'; }
export async function parse(list) {
  const files = await expand(list, (p) => /\.vcf$|\.vcard$/i.test(p));
  const cs = [];
  for (const { path, file } of files) for (const c of readVcf(await bytesOf(file))) cs.push({ ...c, file: base(path) });
  if (!cs.length) return null;
  return { contacts: cs, dups: duplicates(cs), versions: byCount(tally(cs, (c) => c.version || '?')), orgs: byCount(tally(cs.filter((c) => c.org), (c) => c.org)).slice(0, 15), withPhoto: cs.filter((c) => c.photo).length };
}
