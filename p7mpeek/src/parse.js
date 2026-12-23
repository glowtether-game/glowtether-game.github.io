// Signed files (.p7m, CAdES "enveloping" signatures used for Italian e-invoices, PEC and public bodies; also .p7s detached signatures):
// takes the signed file out (also nested .p7m.p7m), and lists signers and certificates. The signature itself is NOT verified.
import { bytesOf, base, td, der, derBytes, oid, octets, sniffType, b64, extOfType } from '../vendor/util.js';

const N = { '2.5.4.3': 'CN', '2.5.4.4': 'SN', '2.5.4.42': 'GN', '2.5.4.5': 'serialNumber', '2.5.4.6': 'C', '2.5.4.7': 'L', '2.5.4.8': 'ST', '2.5.4.10': 'O', '2.5.4.11': 'OU', '2.5.4.12': 'title', '2.5.4.97': 'organizationIdentifier', '1.2.840.113549.1.9.1': 'email', '2.5.4.46': 'dnQualifier' };
const DIGEST = { '2.16.840.1.101.3.4.2.1': 'SHA-256', '2.16.840.1.101.3.4.2.2': 'SHA-384', '2.16.840.1.101.3.4.2.3': 'SHA-512', '1.3.14.3.2.26': 'SHA-1' };
function str(b, n) { const x = derBytes(b, n); if (n.tag === 30) { let s = ''; for (let i = 0; i + 1 < x.length; i += 2) s += String.fromCharCode((x[i] << 8) | x[i + 1]); return s; } return td(x, n.tag === 12 ? 'utf-8' : 'latin1'); }
function name(b, n) { const o = {}; for (const set of n.kids || []) for (const atv of set.kids || []) { const [t, v] = atv.kids; const k = N[oid(b, t)] || oid(b, t); o[k] = o[k] ? o[k] + ', ' + str(b, v) : str(b, v); } return o; }
function time(b, n) { const s = td(derBytes(b, n)); const m = n.tag === 23 ? s.match(/^(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?Z/) : s.match(/^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?/); if (!m) return null; const y = n.tag === 23 ? (+m[1] < 50 ? 2000 : 1900) + +m[1] : +m[1]; return new Date(Date.UTC(y, m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0))); }
const hex = (u) => [...u].map((x) => x.toString(16).padStart(2, '0')).join('').toUpperCase();
export function cert(b, n) {
  const tbs = n.kids[0]; let i = 0; if (tbs.kids[0].cls === 2) i = 1;
  const serial = hex(derBytes(b, tbs.kids[i])); const issuer = name(b, tbs.kids[i + 2]); const val = tbs.kids[i + 3]; const subject = name(b, tbs.kids[i + 4]);
  return { subject, issuer, serial, from: time(b, val.kids[0]), to: time(b, val.kids[1]), who: subject.CN || [subject.GN, subject.SN].filter(Boolean).join(' ') || subject.O || '', org: subject.O || '', id: subject.serialNumber || '', by: issuer.CN || issuer.O || '' };
}
/** DER, or base64 / PEM text of DER */
export function toDer(b) { if (b[0] === 0x30) return b; const s = td(b).replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''); if (/^[A-Za-z0-9+/=]+$/.test(s) && s.length > 40) { try { const d = b64(s); if (d[0] === 0x30) return d; } catch (e) {} } return null; }
export function readSigned(b0) {
  const b = toDer(b0); if (!b) return null;
  let top; try { [top] = der(b); } catch (e) { return null; }
  if (!top?.kids || oid(b, top.kids[0]) !== '1.2.840.113549.1.7.2') return null;
  const sd = top.kids[1].kids[0]; const k = sd.kids;
  const encap = k[2]; const ctype = oid(b, encap.kids[0]); const content = encap.kids[1] ? octets(b, encap.kids[1].kids[0]) : null;
  const certs = []; const signerSet = k[k.length - 1];
  for (const x of k.slice(3, -1)) if (x.cls === 2 && x.tag === 0) for (const c of x.kids || []) { try { certs.push(cert(b, c)); } catch (e) {} }
  const signers = (signerSet.kids || []).map((si) => {
    const sid = si.kids[1]; let serial = '', issuer = {};
    if (sid.tag === 16) { issuer = name(b, sid.kids[0]); serial = hex(derBytes(b, sid.kids[1])); }
    const attrs = si.kids.find((x) => x.cls === 2 && x.tag === 0); let when = null;
    for (const a of attrs?.kids || []) if (oid(b, a.kids[0]) === '1.2.840.113549.1.9.5') when = time(b, a.kids[1].kids[0]);
    const c = certs.find((x) => x.serial === serial) || null;
    return { who: c?.who || issuer.CN || '', org: c?.org || '', id: c?.id || '', by: c?.by || issuer.CN || '', serial, signed: when, from: c?.from || null, to: c?.to || null, digest: DIGEST[oid(b, si.kids[2].kids[0])] || oid(b, si.kids[2].kids[0]) };
  });
  return { contentType: ctype, content, detached: !content, signers, certs };
}
export async function parse(list) {
  const out = [];
  for (const { path, file } of list) {
    if (!/\.(p7m|p7s|p7c|pem)$/i.test(path)) continue;
    let b = await bytesOf(file); let nm = base(path); const layers = [];
    for (let depth = 0; depth < 5; depth++) { const r = readSigned(b); if (!r) break; layers.push(r); if (!r.content) break; b = r.content; nm = nm.replace(/\.p7m$/i, ''); }
    if (!layers.length) continue;
    const last = layers[layers.length - 1]; const data = last.content;
    let inner = nm; const type = data ? sniffType(data) : '';
    if (data && !/\.[a-z0-9]{2,5}$/i.test(inner)) inner += '.' + (extOfType(type) || 'bin');
    out.push({ file: base(path), inner, type, data, layers: layers.length, detached: last.detached, signers: layers.flatMap((l, i) => l.signers.map((s) => ({ ...s, layer: i + 1 }))), certs: layers.flatMap((l) => l.certs) });
  }
  return out.length ? out : null;
}
/** a FatturaPA e-invoice inside: the key facts */
export function fattura(xml) {
  const g = (tag, from = xml) => (from.match(new RegExp(`<(?:\\w+:)?${tag}>([^<]*)<`)) || [, ''])[1];
  if (!/FatturaElettronica/.test(xml)) return null;
  const ced = (xml.match(/<CedentePrestatore>[\s\S]*?<\/CedentePrestatore>/) || [''])[0], ces = (xml.match(/<CessionarioCommittente>[\s\S]*?<\/CessionarioCommittente>/) || [''])[0];
  return { number: g('Numero'), date: g('Data'), total: g('ImportoTotaleDocumento'), currency: g('Divisa'), seller: g('Denominazione', ced) || [g('Nome', ced), g('Cognome', ced)].join(' ').trim(), sellerVat: g('IdCodice', ced), buyer: g('Denominazione', ces) || [g('Nome', ces), g('Cognome', ces)].join(' ').trim(), lines: [...xml.matchAll(/<DettaglioLinee>[\s\S]*?<\/DettaglioLinee>/g)].map((m) => ({ text: g('Descrizione', m[0]), qty: g('Quantita', m[0]), price: g('PrezzoUnitario', m[0]), total: g('PrezzoTotale', m[0]), vat: g('AliquotaIVA', m[0]) })) };
}
