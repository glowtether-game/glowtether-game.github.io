// Reads the XML backups of the Android app "SMS Backup & Restore" (sms-YYYYMMDDhhmmss.xml, calls-….xml) in pieces,
// so files of several GB never have to be in memory as one string.
//   <smses count="…"><sms address date type body contact_name …/><mms date address msg_box contact_name …><parts><part ct name text data/></parts><addrs><addr address type/></addrs></mms></smses>
//   <calls count="…"><call number duration date type contact_name …/></calls>

/** XML entities, including the app's way of writing emoji as two numeric entities (&#55357;&#56832;). */
export function unxml(s) {
  if (!s || s.indexOf('&') < 0) return s || '';
  return s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => {
    if (e[0] === '#') { const n = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10); return n <= 0xffff ? String.fromCharCode(n) : String.fromCodePoint(n); }
    return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e.toLowerCase()];
  });
}
export function attrs(tag) {
  const o = {}; const re = /([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g; let m;
  while ((m = re.exec(tag))) o[m[1]] = unxml(m[2] ?? m[3]);
  return o;
}

/** Index of the '>' that ends the tag starting at lt (a '>' inside quotes does not count), or -1. */
function tagEnd(s, lt) {
  let q = '';
  for (let i = lt + 1; i < s.length; i++) { const c = s[i]; if (q) { if (c === q) q = ''; } else if (c === '"' || c === "'") q = c; else if (c === '>') return i; }
  return -1;
}

/** Push text in pieces; returns the finished records: { kind: 'sms'|'mms'|'call', a: attributes, parts?, addrs? } */
export class Scanner {
  constructor() { this.buf = ''; this.mms = null; }
  push(chunk) {
    this.buf += chunk;
    const out = []; let pos = 0; const B = this.buf;
    for (;;) {
      if (this.mms) {
        const end = B.indexOf('</mms>', pos);
        if (end < 0) { this.buf = B.slice(pos); this._mmsInner(); return out; }
        this.mms.inner += B.slice(pos, end); pos = end + 6;
        out.push(this._finishMms()); continue;
      }
      const lt = B.indexOf('<', pos);
      if (lt < 0) { this.buf = ''; return out; }
      const gt = tagEnd(B, lt);
      if (gt < 0) { this.buf = B.slice(lt); return out; }
      const tag = B.slice(lt, gt + 1); pos = gt + 1;
      const name = (tag.match(/^<\s*([\w-]+)/) || [])[1];
      if (name === 'sms' || name === 'call') out.push({ kind: name, a: attrs(tag) });
      else if (name === 'mms') { const a = attrs(tag); if (/\/\s*>$/.test(tag)) out.push({ kind: 'mms', a, parts: [], addrs: [] }); else this.mms = { a, inner: '' }; }
    }
  }
  // keep memory small inside a long <mms>: move whole finished child tags into `inner`
  _mmsInner() { // move finished child tags (<part …/>, <addr …/>, <parts>, …) into `inner`
    let at = 0;
    for (;;) { const lt = this.buf.indexOf('<', at); if (lt < 0) { at = this.buf.length; break; } const gt = tagEnd(this.buf, lt); if (gt < 0) { at = lt; break; } at = gt + 1; }
    this.mms.inner += this.buf.slice(0, at); this.buf = this.buf.slice(at);
  }
  _finishMms() {
    const { a, inner } = this.mms; this.mms = null;
    const parts = [], addrs = []; const re = /<(part|addr)\b((?:[^>"']|"[^"]*"|'[^']*')*?)\/?>/g; let m;
    while ((m = re.exec(inner))) (m[1] === 'part' ? parts : addrs).push(attrs(m[2]));
    return { kind: 'mms', a, parts, addrs };
  }
}

/** Phone numbers to one key: digits only, last 9 digits (so "+1 555-0101" and "5550101" with area code match). */
export function numKey(n) { const d = String(n || '').replace(/[^\d]/g, ''); return d.length > 9 ? d.slice(-9) : d || String(n || '').trim().toLowerCase(); }
const named = (n) => (n && n !== '(Unknown)' && n !== 'null' ? n : '');
const CALL = { 1: 'in', 2: 'out', 3: 'missed', 4: 'voicemail', 5: 'rejected', 6: 'blocked', 7: 'in' };
export const dur = (s) => { s = +s || 0; const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

/**
 * records -> { convs: [{ id, name, messages: [{ ts, from, text, sys, files: [{ name, ct, data(base64) }] }] }], calls: [...] }
 * labels: { me, call: { in, out, missed, … } }
 */
export function build(records, labels = { me: 'Me', call: { in: 'Incoming call', out: 'Outgoing call', missed: 'Missed call', voicemail: 'Voicemail', rejected: 'Rejected call', blocked: 'Blocked call' } }) {
  const convs = new Map(); const names = new Map(); const seen = new Set(); const calls = [];
  const conv = (key, name) => { if (!convs.has(key)) convs.set(key, { id: key, name: '', number: '', messages: [] }); const c = convs.get(key); if (name && !c.name) c.name = name; return c; };
  for (const r of records) { const a = r.a; const nm = named(a.contact_name); if (nm) { if (r.kind === 'call') names.set(numKey(a.number), nm); else if (a.address && !a.address.includes('~')) names.set(numKey(a.address), nm); } }
  for (const r of records) {
    const a = r.a; const ts = a.date ? new Date(+a.date) : null;
    if (r.kind === 'sms') {
      const k = numKey(a.address); const key = 'sms|' + k + '|' + a.date + '|' + a.type + '|' + (a.body || '');
      if (seen.has(key)) continue; seen.add(key);
      const c = conv(k, names.get(k)); c.number = c.number || a.address;
      const sent = a.type === '2' || a.type === '4' || a.type === '5' || a.type === '6';
      c.messages.push({ ts, from: sent ? labels.me : c.name || a.address, text: (a.subject && a.subject !== 'null' ? a.subject + '\n' : '') + (a.body || ''), sys: false, files: [] });
    } else if (r.kind === 'mms') {
      const all = String(a.address || '').split('~').map((x) => x.trim()).filter(Boolean);
      const k = all.length > 1 ? all.map(numKey).sort().join('~') : numKey(all[0]);
      const key = 'mms|' + k + '|' + a.date + '|' + (a.m_id || '') + '|' + r.parts.length;
      if (seen.has(key)) continue; seen.add(key);
      const groupName = all.length > 1 ? all.map((x) => names.get(numKey(x)) || x).join(', ') : names.get(k);
      const c = conv(k, named(a.contact_name) && all.length < 2 ? named(a.contact_name) : groupName); c.number = c.number || a.address;
      const sent = a.msg_box === '2' || a.msg_box === '4';
      const fromAddr = (r.addrs.find((x) => x.type === '137') || {}).address;
      const from = sent ? labels.me : (fromAddr && (names.get(numKey(fromAddr)) || fromAddr)) || c.name || a.address;
      const text = r.parts.filter((p) => p.ct === 'text/plain' && p.text && p.text !== 'null').map((p) => p.text).join('\n');
      const files = r.parts.filter((p) => p.ct !== 'text/plain' && p.ct !== 'application/smil' && p.data).map((p, i) => ({ name: p.cl && p.cl !== 'null' ? p.cl : p.name && p.name !== 'null' ? p.name : `mms-${a.date}-${i + 1}.${(p.ct.split('/')[1] || 'bin').replace('jpeg', 'jpg')}`, ct: p.ct, data: p.data }));
      if (!text && !files.length) continue;
      c.messages.push({ ts, from, text, sys: false, files });
    } else if (r.kind === 'call') {
      const key = 'call|' + numKey(a.number) + '|' + a.date + '|' + a.type;
      if (seen.has(key)) continue; seen.add(key);
      const kind = CALL[a.type] || 'in';
      const who = named(a.contact_name) || names.get(numKey(a.number)) || a.number || '';
      calls.push({ ts, who, number: a.number, kind, seconds: +a.duration || 0 });
    }
  }
  const out = [...convs.values()].filter((c) => c.messages.length).map((c) => ({ ...c, name: c.name || c.number || c.id }));
  for (const c of out) c.messages.sort((x, y) => (x.ts || 0) - (y.ts || 0));
  out.sort((x, y) => (y.messages[y.messages.length - 1].ts || 0) - (x.messages[x.messages.length - 1].ts || 0));
  calls.sort((x, y) => (x.ts || 0) - (y.ts || 0));
  return { convs: out, calls: calls.map((c) => ({ ...c, label: labels.call[c.kind] || c.kind })) };
}

/** base64 -> bytes (for MMS pictures) */
export function b64bytes(s) {
  const bin = typeof atob === 'function' ? atob(s.replace(/\s+/g, '')) : Buffer.from(s, 'base64').toString('binary');
  const u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u;
}
