// LinkedIn "Get a copy of your data" zip: Connections.csv (with "Notes:" lines above the header), messages.csv,
// Profile.csv, Positions.csv, Education.csv, Skills.csv, Shares.csv, Invitations.csv, Endorsement_Received_Info.csv.
import { textOf, csvObjects, expand, base, parseDate, tally, byCount, byKey, ymd } from '../vendor/util.js';

const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
/** "01 Jan 2024" (Connections), "Jan 2020" (Positions) */
export function liDate(s) { const m = String(s || '').match(/^(?:(\d{1,2}) )?([A-Za-z]{3})[a-z]* (\d{4})$/); if (m && MON[m[2].toLowerCase()] != null) return new Date(+m[3], MON[m[2].toLowerCase()], +(m[1] || 1)); return parseDate(s); }
export async function parse(list) {
  const files = await expand(list, (p) => /\.csv$/i.test(p));
  const T = {};
  for (const { path, file } of files) T[base(path).toLowerCase().replace(/\.csv$/, '')] = csvObjects(await textOf(file), ['First Name', 'CONVERSATION ID', 'Company Name', 'ShareLink', 'Name', 'School Name', 'From', 'Endorser First Name']).rows;
  if (!T.connections && !T.messages) return null;
  const prof = (T.profile || [])[0] || {};
  const meName = [prof['First Name'], prof['Last Name']].filter(Boolean).join(' ');
  const connections = (T.connections || []).map((r) => ({ name: [r['First Name'], r['Last Name']].filter(Boolean).join(' '), company: r.Company || '', position: r.Position || '', email: r['Email Address'] || '', url: r.URL || '', on: liDate(r['Connected On']) })).sort((a, b) => (b.on || 0) - (a.on || 0));
  const threads = new Map();
  for (const r of T.messages || []) {
    const id = r['CONVERSATION ID'] || r['CONVERSATION TITLE']; const th = threads.get(id) || { id, title: r['CONVERSATION TITLE'] || '', messages: [], people: new Set() }; threads.set(id, th);
    const from = r.FROM || ''; const me = meName ? from === meName : false;
    th.people.add(from); String(r.TO || '').split(/,\s*/).forEach((x) => x && th.people.add(x));
    th.messages.push({ from, me, time: parseDate(r.DATE), text: (r.SUBJECT ? `【${r.SUBJECT}】\n` : '') + (r.CONTENT || '').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''), folder: r.FOLDER });
  }
  const chats = [...threads.values()].map((th) => { th.messages.sort((a, b) => (a.time || 0) - (b.time || 0)); if (!th.title) th.title = [...th.people].filter((p) => p && p !== meName).join(', ') || 'LinkedIn'; delete th.people; return th; }).filter((t) => t.messages.length);
  chats.sort((a, b) => (b.messages.at(-1).time || 0) - (a.messages.at(-1).time || 0));
  const positions = (T.positions || []).map((r) => ({ company: r['Company Name'], title: r.Title, from: r['Started On'], to: r['Finished On'] || '', where: r.Location || '', text: r.Description || '' }));
  const shares = (T.shares || []).map((r) => ({ date: parseDate(r.Date), text: (r.ShareCommentary || '').replace(/^"|"$/g, ''), link: r.ShareLink || '', url: r.SharedUrl || '' })).sort((a, b) => (b.date || 0) - (a.date || 0));
  return { me: meName, headline: prof.Headline || '', connections, chats, positions, shares, skills: (T.skills || []).map((r) => r.Name).filter(Boolean),
    companies: byCount(tally(connections, (c) => c.company)).slice(0, 15), titles: byCount(tally(connections, (c) => c.position)).slice(0, 15),
    perYear: byKey(tally(connections.filter((c) => c.on && !isNaN(c.on)), (c) => String(c.on.getFullYear()))), withEmail: connections.filter((c) => c.email).length };
}
/** Contacts for Outlook / Google Contacts (CSV) */
export const contactsCsv = (cs) => [['First Name', 'Last Name', 'E-mail Address', 'Company', 'Job Title', 'Web Page', 'Notes'], ...cs.map((c) => { const [f, ...l] = c.name.split(' '); return [f, l.join(' '), c.email, c.company, c.position, c.url, c.on ? 'LinkedIn connection since ' + ymd(c.on) : '']; })];
