// Bank and credit card files -> accounts and transactions. No DOM: tested in Node.
// OFX 1.x (SGML: leaf tags are not closed), OFX 2.x (XML), QFX (Quicken) and QBO (QuickBooks) are OFX inside.
// QIF: "!Type:Bank" then records of lines (D date, T amount, P payee, M memo, L category, N number, C cleared) ending with "^".
// Investment statements (INVSTMTRS, !Type:Invst) are not read: the app says so.

/** Bytes -> text: UTF-8, else the charset the OFX header names, else Windows-1252. */
export function decode(u8) {
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u8).replace(/^\ufeff/, ''); } catch (e) {}
  const head = new TextDecoder('latin1').decode(u8.subarray(0, 400));
  const enc = /CHARSET:\s*(SHIFT_JIS|SJIS|932|CSWINDOWS31J)/i.test(head) || /encoding="(shift_jis|sjis)"/i.test(head) ? 'shift_jis' : 'windows-1252';
  return new TextDecoder(enc).decode(u8);
}

const ent = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
/** The text of a leaf tag inside a block: works for <NAME>x and <NAME>x</NAME>. */
function leaf(block, tag) { const m = block.match(new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i')); return m ? ent(m[1].trim()) : ''; }
function blocks(text, tag) { const out = []; const re = new RegExp(`<${tag}>([\\s\\S]*?)</${tag}>`, 'gi'); let m; while ((m = re.exec(text))) out.push(m[1]); return out; }

/** "20240105120000.000[-5:EST]" -> "2024-01-05" (the posting day as written; no time zone change) */
export function ofxDate(s) { const m = String(s || '').match(/^(\d{4})(\d\d)(\d\d)/); return m ? `${m[1]}-${m[2]}-${m[3]}` : ''; }
const num = (s) => { const v = parseFloat(String(s || '').replace(/\s/g, '').replace(/,(?=\d{3}(\D|$))/g, '')); return isFinite(v) ? v : 0; };
/** OFX amounts may use a decimal comma ("-45,20"). */
const ofxNum = (s) => { s = String(s || '').trim(); if (/^-?\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.'); return num(s); };

export function isOfx(text) { return /<OFX>|OFXHEADER/i.test(text.slice(0, 2000)); }

/** OFX/QFX/QBO text -> { accounts: [{ id, type, bank, currency, balance, balanceDate, transactions }], investment: bool } */
export function parseOfx(text, file = '') {
  const accounts = [];
  const stmts = [...blocks(text, 'STMTRS').map((b) => ['bank', b]), ...blocks(text, 'CCSTMTRS').map((b) => ['card', b])];
  for (const [kind, b] of stmts) {
    const from = blocks(b, kind === 'bank' ? 'BANKACCTFROM' : 'CCACCTFROM')[0] || b;
    const acct = leaf(from, 'ACCTID'), type = kind === 'card' ? 'CREDITCARD' : leaf(from, 'ACCTTYPE') || 'BANK', bank = leaf(from, 'BANKID');
    const cur = leaf(b, 'CURDEF');
    const bal = blocks(b, 'LEDGERBAL')[0];
    const tx = blocks(b, 'STMTTRN').map((t) => ({
      date: ofxDate(leaf(t, 'DTPOSTED') || leaf(t, 'DTUSER')), amount: ofxNum(leaf(t, 'TRNAMT')), payee: leaf(t, 'NAME') || leaf(blocks(t, 'PAYEE')[0] || '', 'NAME'), memo: leaf(t, 'MEMO'),
      type: leaf(t, 'TRNTYPE'), id: leaf(t, 'FITID'), number: leaf(t, 'CHECKNUM') || leaf(t, 'REFNUM'), category: '',
    })).filter((t) => t.date);
    accounts.push({ id: acct || file, name: acct ? `${type} ${mask(acct)}` : file, type, bank, currency: cur, balance: bal ? ofxNum(leaf(bal, 'BALAMT')) : null, balanceDate: bal ? ofxDate(leaf(bal, 'DTASOF')) : '', transactions: tx, file });
  }
  return { accounts, investment: /<INVSTMTRS>/i.test(text) };
}
export const mask = (id) => (String(id).length > 4 ? '…' + String(id).slice(-4) : String(id));

/** The day order of the QIF dates of one file: 'mdy' (US Quicken) unless a first part is above 12. */
function qifOrder(dates) {
  for (const d of dates) { const m = d.match(/^\s*(\d{1,2})[/.\-](\d{1,2})/); if (m && +m[1] > 12) return 'dmy'; }
  return 'mdy';
}
/** "1/5/2024", "01/05/24", "1/ 5'24", "2024-01-05", "05.01.2024" -> "2024-01-05" */
export function qifDate(s, order = 'mdy') {
  s = String(s || '').trim().replace(/'\s*/g, '/').replace(/\s+/g, '');
  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/);
  if (!m) return '';
  let y = +m[3]; if (m[3].length === 2) y += y < 70 ? 2000 : 1900;
  const [mo, d] = order === 'dmy' ? [+m[2], +m[1]] : [+m[1], +m[2]];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return '';
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** QIF text -> { accounts, investment } */
export function parseQif(text, file = '') {
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');
  const accounts = []; let acct = null, type = 'Bank', rec = {}, inAccountList = false, investment = false;
  const dates = lines.filter((l) => l[0] === 'D').map((l) => l.slice(1));
  const order = qifOrder(dates);
  const current = () => { if (!acct) { acct = { id: file, name: file.replace(/\.qif$/i, ''), type, bank: '', currency: '', balance: null, balanceDate: '', transactions: [], file }; accounts.push(acct); } return acct; };
  for (const raw of lines) {
    const l = raw.replace(/\s+$/, ''); if (!l) continue;
    if (l[0] === '!') {
      const h = l.toLowerCase();
      if (h.startsWith('!account')) { inAccountList = true; rec = {}; continue; }
      if (h.startsWith('!type:')) { const ty = l.slice(6).trim(); if (/^invst/i.test(ty)) investment = true; type = ty; inAccountList = false; if (/^(cat|class|memorized)/i.test(ty)) type = 'skip'; if (acct && acct.transactions.length === 0) acct.type = ty; continue; }
      continue;
    }
    if (l === '^') {
      if (inAccountList) { acct = { id: rec.N || file, name: rec.N || file, type: rec.T || type, bank: '', currency: '', balance: null, balanceDate: '', transactions: [], file }; accounts.push(acct); inAccountList = false; }
      else if (type !== 'skip' && !/^invst/i.test(type) && rec.D) {
        const date = qifDate(rec.D, order);
        if (date) current().transactions.push({ date, amount: num(rec.T ?? rec.U), payee: rec.P || '', memo: rec.M || '', type: '', id: '', number: rec.N || '', category: (rec.L || '').replace(/^\[(.*)\]$/, 'Transfer: $1'), cleared: rec.C || '', splits: rec.S || [] });
      }
      rec = {}; continue;
    }
    const k = l[0], v = l.slice(1).trim();
    if (k === 'S') (rec.S = rec.S || []).push({ category: v });
    else if (k === '$' && rec.S && rec.S.length) rec.S[rec.S.length - 1].amount = num(v);
    else if (k === 'E' && rec.S && rec.S.length) rec.S[rec.S.length - 1].memo = v;
    else rec[k] = v;
  }
  return { accounts: accounts.filter((a) => a.transactions.length), investment };
}

/** Any of the supported files: name decides QIF, the content decides OFX. */
export function parseFile(name, u8) {
  const text = decode(u8);
  if (/\.qif$/i.test(name) || (/^\s*!(Type|Account|Option)/i.test(text) && !isOfx(text))) return parseQif(text, name);
  if (isOfx(text)) return parseOfx(text, name);
  return { accounts: [], investment: false };
}

/** Merge accounts with the same id (overlapping downloads): transactions kept once (by FITID, else date+amount+payee+number). */
export function mergeAccounts(list) {
  const by = new Map();
  for (const a of list) {
    const k = (a.bank || '') + '|' + a.id;
    if (!by.has(k)) { by.set(k, { ...a, transactions: [], files: [] }); }
    const m = by.get(k); m.files.push(a.file);
    if (a.balanceDate && (!m.balanceDate || a.balanceDate >= m.balanceDate)) { m.balance = a.balance; m.balanceDate = a.balanceDate; }
    const seen = new Set(m.transactions.map(key));
    for (const t of a.transactions) { const kk = key(t); if (seen.has(kk)) continue; seen.add(kk); m.transactions.push(t); }
  }
  for (const m of by.values()) m.transactions.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return [...by.values()];
}
const key = (t) => (t.id ? 'id:' + t.id : `${t.date}|${t.amount}|${t.payee}|${t.number}`);

/** Rows for a table: every transaction of the given accounts, filtered. f: { from, to, q } */
export function rows(accounts, f = {}) {
  const q = (f.q || '').toLowerCase(); const out = [];
  for (const a of accounts) for (const t of a.transactions) {
    if (f.from && t.date < f.from) continue; if (f.to && t.date > f.to) continue;
    if (q && !`${t.payee} ${t.memo} ${t.category} ${t.number}`.toLowerCase().includes(q)) continue;
    out.push({ ...t, account: a.name, currency: a.currency });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

/** Money in, money out, and totals by category (QIF) or payee (OFX has no categories). */
export function totals(list) {
  let inc = 0, out = 0; const cat = new Map();
  for (const t of list) {
    if (t.amount >= 0) inc += t.amount; else out += t.amount;
    const k = t.category || t.payee || '—'; const r = cat.get(k) || { name: k, in: 0, out: 0, n: 0 }; if (t.amount >= 0) r.in += t.amount; else r.out += t.amount; r.n++; cat.set(k, r);
  }
  const r2 = (v) => Math.round(v * 100) / 100;
  return { in: r2(inc), out: r2(out), net: r2(inc + out), n: list.length, groups: [...cat.values()].map((g) => ({ ...g, in: r2(g.in), out: r2(g.out) })).sort((a, b) => a.out - b.out || b.in - a.in) };
}

export const CSV_HEAD = ['date', 'account', 'payee', 'memo', 'category', 'number', 'type', 'amount', 'currency', 'id'];
export const csvRow = (t) => [t.date, t.account, t.payee, t.memo, t.category, t.number, t.type, t.amount.toFixed(2), t.currency || '', t.id];
