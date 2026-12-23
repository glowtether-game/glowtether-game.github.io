// Bank statement files: SWIFT MT940 / MT942 (.sta, .mt940, .txt) and ISO 20022 CAMT.053 / .052 / .054 (.xml, also zipped).
// Transactions with counterparty, purpose and references; opening and closing balances, checked against the sum of the movements.
import { textOf, expand, base, parseXml, all, first, kids, childText, local, text, tally, byCount, byKey, round2, decodeText, bytesOf } from '../vendor/util.js';

const num = (s) => Number(String(s || '0').replace(',', '.'));
const yymmdd = (s) => (s ? `20${s.slice(0, 2)}-${s.slice(2, 4)}-${s.slice(4, 6)}` : '');
/** German / Austrian structured :86: (GVC?00…?20…?32…) */
export function field86(t) {
  t = t.replace(/\r?\n/g, ''); if (!/^\d{3}\?/.test(t) && !/\?2\d/.test(t)) return { text: t.trim() };
  const parts = {}; for (const m of t.matchAll(/\?(\d\d)([^?]*)/g)) (parts[m[1]] ||= []).push(m[2]);
  const purpose = Object.keys(parts).filter((k) => +k >= 20 && +k <= 29 || +k >= 60 && +k <= 63).sort().map((k) => parts[k].join('')).join('');
  const sepa = {}; for (const m of purpose.matchAll(/(EREF|KREF|MREF|CRED|DEBT|SVWZ|ABWA|ABWE|IBAN|BIC)\+(.*?)(?=(EREF|KREF|MREF|CRED|DEBT|SVWZ|ABWA|ABWE|IBAN|BIC)\+|$)/g)) sepa[m[1]] = m[2].trim();
  return { code: t.slice(0, 3), booking: (parts['00'] || []).join(''), text: (sepa.SVWZ || purpose).trim(), name: [...(parts['32'] || []), ...(parts['33'] || [])].join('').trim(), iban: (parts['31'] || []).join('') || (parts['38'] || []).join(''), bic: (parts['30'] || []).join(''), ref: sepa.EREF || '' };
}
export function readMt940(txt) {
  const msgs = txt.replace(/\r\n?/g, '\n').split(/\n-\}|\n-\s*\n|^-$/m); const stmts = [];
  for (const m of msgs) {
    const body = (m.match(/\{4:\n?([\s\S]*)/) || [, m])[1]; const tags = []; let cur = null;
    for (const line of body.split('\n')) { const tm = line.match(/^:(\d\d[A-Z]?):(.*)$/); if (tm) { cur = { tag: tm[1], val: tm[2] }; tags.push(cur); } else if (cur && line && line !== '-}' && line !== '-') cur.val += '\n' + line; }
    if (!tags.some((x) => x.tag === '61' || x.tag.startsWith('60'))) continue;
    const st = { account: '', number: '', open: null, close: null, currency: '', tx: [] }; let last = null;
    for (const { tag, val } of tags) {
      if (tag === '25') st.account = val.trim(); else if (tag === '28C') st.number = val.trim();
      else if (/^60[FM]$/.test(tag) || /^62[FM]$/.test(tag)) { const b = val.match(/^([CD])(\d{6})([A-Z]{3})([\d,]+)/); if (b) { const amt = (b[1] === 'D' ? -1 : 1) * num(b[4]); st.currency = b[3]; if (tag.startsWith('60') && !st.open) st.open = { date: yymmdd(b[2]), amount: amt }; if (tag.startsWith('62')) st.close = { date: yymmdd(b[2]), amount: amt }; } }
      else if (tag === '61') { const x = val.match(/^(\d{6})(\d{4})?(R?[CD])([A-Z])?([\d,]+)([A-Z]\w{3})([^\n/]*)(?:\/\/([^\n]*))?(?:\n([\s\S]*))?/); if (!x) continue; const sign = x[3].endsWith('D') ? -1 : 1; last = { date: yymmdd(x[1]), value: x[2] ? `20${x[1].slice(0, 2)}-${x[2].slice(0, 2)}-${x[2].slice(2)}` : yymmdd(x[1]), amount: (x[3].startsWith('R') ? -sign : sign) * num(x[5]), currency: st.currency, type: x[6], ref: x[7].trim(), bankRef: (x[8] || '').trim(), extra: (x[9] || '').trim(), name: '', text: '', iban: '', account: st.account }; st.tx.push(last); }
      else if (tag === '86' && last) { const f = field86(val); Object.assign(last, { text: f.text, name: f.name || '', iban: f.iban || '', ref: f.ref || last.ref }); }
    }
    stmts.push(st);
  }
  return stmts;
}
export function readCamt(xml) {
  const doc = parseXml(xml); const f1 = (n, k) => (n && n.kids ? first(n, k) : null); const root = all(doc).find((n) => /^(BkToCstmrStmt|BkToCstmrAcctRpt|BkToCstmrDbtCdtNtfctn)$/.test(local(n.name))); if (!root) return [];
  const path = (n, ...ns) => { let x = n; for (const k of ns) { x = x && f1(x, k); } return x; };
  const tx = (x) => text(x || '').trim();
  return kids(root).filter((n) => /^(Stmt|Rpt|Ntfctn)$/.test(local(n.name))).map((s) => {
    const acct = path(s, 'Acct', 'Id'); const st = { account: tx(f1(acct, 'IBAN')) || tx(f1(acct, 'Id')), number: tx(f1(s, 'ElctrncSeqNb')) || tx(f1(s, 'Id')), open: null, close: null, currency: tx(path(s, 'Acct', 'Ccy')), tx: [] };
    for (const b of kids(s, 'Bal')) { const cd = tx(path(b, 'Tp', 'CdOrPrtry', 'Cd')); const amtN = f1(b, 'Amt'); const v = (tx(f1(b, 'CdtDbtInd')) === 'DBIT' ? -1 : 1) * num(tx(amtN)); const d = tx(path(b, 'Dt', 'Dt')) || tx(path(b, 'Dt', 'DtTm')).slice(0, 10); if (/OPBD|PRCD/.test(cd) && !st.open) st.open = { date: d, amount: v }; if (/CLBD/.test(cd)) st.close = { date: d, amount: v }; st.currency ||= amtN?.attrs?.Ccy || ''; }
    for (const e of kids(s, 'Ntry')) {
      const amtN = f1(e, 'Amt'); const sign = tx(f1(e, 'CdtDbtInd')) === 'DBIT' ? -1 : 1; const rev = tx(f1(e, 'RvslInd')) === 'true';
      const dets = (e ? all(e, 'TxDtls') : []); const base0 = { date: tx(path(e, 'BookgDt', 'Dt')) || tx(path(e, 'BookgDt', 'DtTm')).slice(0, 10), value: tx(path(e, 'ValDt', 'Dt')) || tx(path(e, 'ValDt', 'DtTm')).slice(0, 10), currency: amtN?.attrs?.Ccy || st.currency, bankRef: tx(f1(e, 'AcctSvcrRef')), type: tx(path(e, 'BkTxCd', 'Prtry', 'Cd')) || tx(path(e, 'BkTxCd', 'Domn', 'Fmly', 'SubFmlyCd')), account: st.account, extra: tx(f1(e, 'AddtlNtryInf')) };
      const one = (d, amount) => { const out = sign === -1; const party = d && (path(d, 'RltdPties', out ? 'Cdtr' : 'Dbtr') || path(d, 'RltdPties', out ? 'Cdtr' : 'Dbtr')); const nm = tx(f1(party, 'Nm')) || tx(path(party, 'Pty', 'Nm')); const ib = tx(path(d, 'RltdPties', out ? 'CdtrAcct' : 'DbtrAcct', 'Id', 'IBAN')); return { ...base0, amount: (rev ? -1 : 1) * amount, name: nm, iban: ib, text: d ? all(d, 'Ustrd').map(tx).join(' ') || tx(path(d, 'RmtInf', 'Strd', 'CdtrRefInf', 'Ref')) : base0.extra, ref: d ? tx(path(d, 'Refs', 'EndToEndId')).replace(/^NOTPROVIDED$/, '') : '' }; };
      if (dets.length > 1) for (const d of dets) st.tx.push(one(d, sign * num(tx(path(d, 'AmtDtls', 'TxAmt', 'Amt')) || tx(f1(d, 'Amt')))));
      else st.tx.push(one(dets[0], sign * num(tx(amtN))));
    }
    return st;
  });
}
export async function parse(list) {
  const files = await expand(list, (p) => /\.(sta|mt940|mt942|940|txt|xml|camt|053|052|054)$/i.test(p));
  const stmts = [];
  for (const { path, file } of files) { const t = decodeText(await bytesOf(file)); const r = /<Document|BkToCstmr/.test(t.slice(0, 2000)) ? readCamt(t) : /:20:|:61:|:60F:/.test(t) ? readMt940(t) : []; for (const s of r) stmts.push({ ...s, file: base(path) }); }
  if (!stmts.length) return null;
  for (const s of stmts) { const sum = round2(s.tx.reduce((a, x) => a + x.amount, 0)); s.sum = sum; s.check = s.open && s.close ? round2(s.open.amount + sum - s.close.amount) : null; }
  const tx = stmts.flatMap((s) => s.tx.map((x) => ({ ...x, file: s.file }))).sort((a, b) => (a.date < b.date ? 1 : -1));
  const months = {}; for (const x of tx) { const k = x.date.slice(0, 7) + ' ' + x.currency; const m = (months[k] ||= { month: x.date.slice(0, 7), currency: x.currency, in: 0, out: 0, n: 0 }); if (x.amount > 0) m.in = round2(m.in + x.amount); else m.out = round2(m.out - x.amount); m.n++; }
  return { stmts, tx, months: Object.values(months).sort((a, b) => (a.month < b.month ? 1 : -1)), names: byCount(tally(tx.filter((x) => x.name), (x) => x.name, (x) => Math.abs(x.amount))).map(([k, v]) => [k, round2(v)]).slice(0, 20), accounts: [...new Set(stmts.map((s) => s.account))] };
}
