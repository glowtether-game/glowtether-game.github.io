// Reads GEDCOM family tree files (5.5, 5.5.1 and 7.0): the export format of Ancestry, MyHeritage, FamilySearch, RootsMagic, Gramps and others.
// Text encodings: UTF-8, UTF-16, ANSI (Windows-1252) and ANSEL (the old library character set used by many 5.5 files).

// ---------- encodings ----------
const ANSEL = { 0xa1: 'Ł', 0xa2: 'Ø', 0xa3: 'Đ', 0xa4: 'Þ', 0xa5: 'Æ', 0xa6: 'Œ', 0xa7: 'ʹ', 0xa8: '·', 0xa9: '♭', 0xaa: '®', 0xab: '±', 0xac: 'Ơ', 0xad: 'Ư', 0xae: 'ʼ',
  0xb0: 'ʻ', 0xb1: 'ł', 0xb2: 'ø', 0xb3: 'đ', 0xb4: 'þ', 0xb5: 'æ', 0xb6: 'œ', 0xb7: 'ʺ', 0xb8: 'ı', 0xb9: '£', 0xba: 'ð', 0xbc: 'ơ', 0xbd: 'ư', 0xc0: '°', 0xc1: 'ℓ', 0xc2: '℗',
  0xc3: '©', 0xc4: '♯', 0xc5: '¿', 0xc6: '¡', 0xc7: 'ß', 0xc8: '€' };
const ANSEL_COMB = { 0xe0: '\u0309', 0xe1: '\u0300', 0xe2: '\u0301', 0xe3: '\u0302', 0xe4: '\u0303', 0xe5: '\u0304', 0xe6: '\u0306', 0xe7: '\u0307', 0xe8: '\u0308', 0xe9: '\u030c',
  0xea: '\u030a', 0xeb: '\ufe20', 0xec: '\ufe21', 0xed: '\u0315', 0xee: '\u030b', 0xef: '\u0310', 0xf0: '\u0327', 0xf1: '\u0328', 0xf2: '\u0323', 0xf3: '\u0324', 0xf4: '\u0325',
  0xf5: '\u0333', 0xf6: '\u0332', 0xf7: '\u0326', 0xf8: '\u031c', 0xf9: '\u032e', 0xfa: '\ufe22', 0xfb: '\ufe23', 0xfe: '\u0313' };
export function anselDecode(u8) {
  let out = '', pend = '';
  for (let i = 0; i < u8.length; i++) {
    const b = u8[i];
    if (ANSEL_COMB[b]) { pend += ANSEL_COMB[b]; continue; } // ANSEL puts the accent before the letter
    const ch = b < 0x80 ? String.fromCharCode(b) : ANSEL[b] || '\ufffd';
    out += ch + pend; pend = '';
  }
  return (out + pend).normalize('NFC');
}

export function decode(u8) {
  if (u8[0] === 0xef && u8[1] === 0xbb && u8[2] === 0xbf) return new TextDecoder('utf-8').decode(u8.subarray(3));
  if (u8[0] === 0xff && u8[1] === 0xfe) return new TextDecoder('utf-16le').decode(u8.subarray(2));
  if (u8[0] === 0xfe && u8[1] === 0xff) return new TextDecoder('utf-16be').decode(u8.subarray(2));
  if (u8[0] === 0x30 && u8[1] === 0) return new TextDecoder('utf-16le').decode(u8);
  if (u8[0] === 0 && u8[1] === 0x30) return new TextDecoder('utf-16be').decode(u8);
  const head = new TextDecoder('latin1').decode(u8.subarray(0, 4000));
  const ch = ((head.match(/\n\s*1\s+CHAR\s+([^\r\n]+)/) || [])[1] || '').trim().toUpperCase();
  if (ch === 'ANSEL') return anselDecode(u8);
  if (ch === 'ANSI' || ch === 'IBMPC' || ch === 'WINDOWS-1252' || ch === 'CP1252') return new TextDecoder('windows-1252').decode(u8);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch (e) { return new TextDecoder('windows-1252').decode(u8); }
}

// ---------- lines -> records ----------
export function parseLines(text) {
  const roots = []; const stack = [];
  for (const raw of text.split(/\r\n|\r|\n/)) {
    const m = raw.match(/^\s*(\d+)\s+(?:(@[^@\s]+@)\s+)?([A-Za-z0-9_]+)(?: (.*))?$/);
    if (!m) continue;
    const level = +m[1], node = { tag: m[3].toUpperCase(), xref: m[2] || '', value: m[4] ?? '', kids: [] };
    if (node.tag === 'CONC' || node.tag === 'CONT') { const p = stack[level - 1]; if (p) p.value += (node.tag === 'CONT' ? '\n' : '') + node.value; continue; }
    stack.length = level; stack[level] = node;
    if (level === 0) roots.push(node); else if (stack[level - 1]) stack[level - 1].kids.push(node);
  }
  return roots;
}
const kid = (n, tag) => n && n.kids.find((k) => k.tag === tag);
const kids = (n, tag) => (n ? n.kids.filter((k) => k.tag === tag) : []);
const val = (n, tag) => (kid(n, tag) || {}).value || '';

// ---------- dates ----------
const MONTHS = { JAN: 1, FEB: 2, MAR: 3, APR: 4, MAY: 5, JUN: 6, JUL: 7, AUG: 8, SEP: 9, OCT: 10, NOV: 11, DEC: 12 };
/** "12 MAR 1890", "ABT 1850", "BET 1850 AND 1860", "BEF 1900" -> { text, year, key (sortable), approx } */
export function gDate(s) {
  const text = String(s || '').trim();
  if (!text) return null;
  const clean = text.replace(/@#D[A-Z ]+@\s*/g, '').toUpperCase();
  const m = clean.match(/(?:(\d{1,2})\s+)?(?:(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)\s+)?(\d{3,4})(?:\/\d{2})?/);
  if (!m) return { text, year: null, key: null, approx: true };
  const y = +m[3], mo = m[2] ? MONTHS[m[2]] : 0, d = m[1] && m[2] ? +m[1] : 0;
  return { text, year: y, key: y * 10000 + mo * 100 + d, approx: /^(ABT|EST|CAL|BEF|AFT|BET|FROM|TO|INT)\b/.test(clean) || !m[2] };
}
const ev = (n, tag) => { const e = kid(n, tag); if (!e) return null; const d = gDate(val(e, 'DATE')); return { date: d, place: val(e, 'PLAC'), yes: true }; };

/** text -> { people: Map(id -> person), families: Map(id -> family), sources: Map, head: { source, version, charset } } */
export function readGedcom(text) {
  const roots = parseLines(text);
  const people = new Map(), families = new Map(), sources = new Map(), notes = new Map();
  const head = roots.find((r) => r.tag === 'HEAD');
  for (const r of roots) {
    if (r.tag === 'NOTE' && r.xref) notes.set(r.xref, r.value);
    if (r.tag === 'SOUR' && r.xref) sources.set(r.xref, { id: r.xref, title: val(r, 'TITL') || val(r, 'ABBR') || r.xref, author: val(r, 'AUTH'), publ: val(r, 'PUBL') });
  }
  for (const r of roots) {
    if (r.tag === 'INDI') {
      const nm = kid(r, 'NAME'); const raw = (nm?.value || '').trim();
      const sm = raw.match(/\/([^/]*)\//);
      const surname = (val(nm, 'SURN') || (sm ? sm[1] : '')).trim();
      const given = (val(nm, 'GIVN') || raw.replace(/\/[^/]*\/?/, '').trim()).replace(/\s+/g, ' ');
      const name = [given, surname].filter(Boolean).join(' ') || '';
      people.set(r.xref, { id: r.xref, name, given, surname, sex: val(r, 'SEX').toUpperCase().slice(0, 1),
        birth: ev(r, 'BIRT') || ev(r, 'CHR') || ev(r, 'BAPM'), death: ev(r, 'DEAT') || ev(r, 'BURI'), burial: ev(r, 'BURI'), occupation: val(r, 'OCCU'),
        famc: kids(r, 'FAMC').map((k) => k.value), fams: kids(r, 'FAMS').map((k) => k.value),
        notes: kids(r, 'NOTE').map((k) => (/^@.*@$/.test(k.value) ? notes.get(k.value) || '' : k.value)).filter(Boolean),
        sources: [...new Set([...kids(r, 'SOUR'), ...r.kids.flatMap((k) => kids(k, 'SOUR'))].map((k) => k.value).filter((v) => sources.has(v)))] });
    } else if (r.tag === 'FAM') {
      families.set(r.xref, { id: r.xref, husb: val(r, 'HUSB'), wife: val(r, 'WIFE'), children: kids(r, 'CHIL').map((k) => k.value), marr: ev(r, 'MARR'), div: ev(r, 'DIV') });
    }
  }
  // links in only one direction (FAM lists a child that does not point back) are completed
  for (const f of families.values()) {
    for (const c of f.children) { const p = people.get(c); if (p && !p.famc.includes(f.id)) p.famc.push(f.id); }
    for (const s of [f.husb, f.wife]) { const p = people.get(s); if (p && !p.fams.includes(f.id)) p.fams.push(f.id); }
  }
  return { people, families, sources, head: { source: val(kid(head, 'SOUR'), 'NAME') || val(head, 'SOUR'), version: val(kid(head, 'GEDC'), 'VERS'), charset: val(head, 'CHAR') } };
}

// ---------- relations ----------
export function parentsOf(t, id) {
  const p = t.people.get(id); const out = [];
  for (const f of p?.famc || []) { const fam = t.families.get(f); if (!fam) continue; for (const x of [fam.husb, fam.wife]) if (x && t.people.has(x) && !out.includes(x)) out.push(x); }
  return out;
}
export function fatherMother(t, id) {
  const p = t.people.get(id); const fam = p && t.families.get(p.famc[0]);
  return fam ? [fam.husb || null, fam.wife || null] : [null, null];
}
export function spousesOf(t, id) {
  const p = t.people.get(id); if (!p) return [];
  return p.fams.map((f) => t.families.get(f)).filter(Boolean).map((fam) => ({ family: fam, spouse: fam.husb === id ? fam.wife : fam.husb, children: fam.children.filter((c) => t.people.has(c)) }));
}
export function childrenOf(t, id) { return spousesOf(t, id).flatMap((s) => s.children); }

/** Ancestors as an Ahnentafel list: index 1 = person, 2 = father, 3 = mother, 4 = father's father … up to `gens` generations. */
export function ahnen(t, id, gens = 4) {
  const a = new Array(2 ** gens).fill(null); a[1] = id;
  for (let i = 1; i < 2 ** (gens - 1); i++) { if (!a[i]) continue; const [f, m] = fatherMother(t, a[i]); a[2 * i] = f; a[2 * i + 1] = m; }
  return a;
}
/** Descendants: [{ id, depth, spouse }] in tree order, up to `gens` generations, each person once. */
export function descendants(t, id, gens = 4) {
  const out = [], seen = new Set();
  const walk = (x, d) => { if (seen.has(x) || d >= gens) return; seen.add(x); out.push({ id: x, depth: d }); for (const s of spousesOf(t, x)) { if (s.spouse) out.push({ id: s.spouse, depth: d, spouseOf: x }); for (const c of s.children) walk(c, d + 1); } };
  walk(id, 0); return out;
}

export const years = (p) => { const b = p.birth?.date?.year, d = p.death?.date?.year; return b || d ? `${b || '?'}–${d || (p.death ? '?' : '')}` : ''; };

// ---------- statistics and checks ----------
export function stats(t) {
  const ps = [...t.people.values()];
  const sur = new Map(), places = new Map(); let men = 0, women = 0; const ages = [];
  for (const p of ps) {
    if (p.surname) sur.set(p.surname, (sur.get(p.surname) || 0) + 1);
    for (const e of [p.birth, p.death]) if (e?.place) places.set(e.place, (places.get(e.place) || 0) + 1);
    if (p.sex === 'M') men++; else if (p.sex === 'F') women++;
    const b = p.birth?.date?.year, d = p.death?.date?.year; if (b && d && d >= b) ages.push(d - b);
  }
  const bs = ps.map((p) => p.birth?.date?.year).filter(Boolean);
  const top = (m, n) => [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, n);
  return { people: ps.length, families: t.families.size, sources: t.sources.size, men, women, earliest: bs.length ? Math.min(...bs) : null, latest: bs.length ? Math.max(...bs) : null,
    avgAge: ages.length ? Math.round(ages.reduce((a, x) => a + x, 0) / ages.length) : null, surnames: top(sur, 15), places: top(places, 15) };
}

/** Problems worth a look: [{ id, code, text }] */
export function check(t) {
  const out = []; const add = (id, code, text) => out.push({ id, code, text });
  const seen = new Map();
  for (const p of t.people.values()) {
    const b = p.birth?.date, d = p.death?.date;
    if (!p.name) add(p.id, 'noname', 'No name');
    if (b?.key && d?.key && d.key < b.key) add(p.id, 'deathbeforebirth', `Died (${d.text}) before being born (${b.text})`);
    if (b?.year && d?.year && d.year - b.year > 110) add(p.id, 'old', `Lived ${d.year - b.year} years`);
    if (b?.year && !d && new Date().getFullYear() - b.year > 120) add(p.id, 'nodeath', `Born ${b.year} and no death recorded`);
    const k = (p.name || '').toLowerCase() + '|' + (b?.year || '');
    if (p.name && b?.year) { if (seen.has(k)) add(p.id, 'duplicate', `Maybe the same person as ${seen.get(k)}`); else seen.set(k, p.id); }
    for (const f of p.famc) {
      const fam = t.families.get(f); if (!fam || !b?.year) continue;
      for (const [pid, role] of [[fam.husb, 'father'], [fam.wife, 'mother']]) {
        const par = t.people.get(pid); if (!par) continue;
        const pb = par.birth?.date?.year, pd = par.death?.date?.year;
        if (pb && b.year - pb < 13) add(p.id, 'youngparent', `The ${role} (${par.name}) was ${b.year - pb} at the birth`);
        if (pb && b.year - pb > (role === 'mother' ? 55 : 80)) add(p.id, 'oldparent', `The ${role} (${par.name}) was ${b.year - pb} at the birth`);
        if (pd && b.year > pd + (role === 'father' ? 1 : 0)) add(p.id, 'afterdeath', `Born ${b.year}, after the ${role} (${par.name}) died in ${pd}`);
      }
    }
  }
  for (const f of t.families.values()) for (const x of [f.husb, f.wife, ...f.children]) if (x && !t.people.has(x)) add(f.id, 'missing', `Family ${f.id} points to ${x}, who is not in the file`);
  return out;
}

export function csvRows(t) {
  const name = (id) => t.people.get(id)?.name || '';
  return [['ID', 'Given names', 'Surname', 'Sex', 'Birth date', 'Birth place', 'Death date', 'Death place', 'Father', 'Mother', 'Spouses', 'Children', 'Occupation'],
    ...[...t.people.values()].map((p) => { const [f, m] = fatherMother(t, p.id); const sp = spousesOf(t, p.id);
      return [p.id.replace(/@/g, ''), p.given, p.surname, p.sex, p.birth?.date?.text || '', p.birth?.place || '', p.death?.date?.text || '', p.death?.place || '', name(f), name(m), sp.map((s) => name(s.spouse)).filter(Boolean).join('; '), sp.flatMap((s) => s.children).map(name).join('; '), p.occupation]; })];
}
