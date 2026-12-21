// Discord data package -> conversations. No DOM: tested in Node.
// Package layout (2024+ and older):
//   Messages/index.json                 { "<channelId>": "Direct Message with name" | "general in Server" | null }
//   Messages/c<channelId>/channel.json  { id, type, name?, guild?: { id, name }, recipients?: [ids] }
//   Messages/c<channelId>/messages.json [{ ID, Timestamp: "2024-01-01 10:00:00", Contents, Attachments: "url url" }]
//   (older) messages/<channelId>/messages.csv   ID,Timestamp,Contents,Attachments  (Timestamp like 2020-05-01 10:00:00.123000+00:00)
//   Account/user.json                   { id, username, global_name, ... }

/** CSV text -> rows (quotes, commas and new lines inside quotes). */
export function csvRows(text) {
  text = String(text).replace(/^\ufeff/, '');
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c !== ''));
}

/** "2024-01-01 10:00:00", "2020-05-01 10:00:00.123000+00:00", ISO -> Date (no zone = UTC, as Discord writes it) */
export function discordTime(s) {
  const m = String(s || '').trim().match(/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d):(\d\d)(\.\d+)?\s*(Z|[+-]\d\d:?\d\d)?$/);
  if (!m) { const d = new Date(s); return isNaN(d) ? null : d; }
  const ms = m[7] ? Math.round(+('0' + m[7]) * 1000) : 0;
  let t = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6], ms);
  if (m[8] && m[8] !== 'Z') { const z = m[8].replace(':', ''); t -= (z[0] === '-' ? -1 : 1) * (+z.slice(1, 3) * 60 + +z.slice(3, 5)) * 60000; }
  return new Date(t);
}

const idOf = (path) => { const m = path.match(/(?:^|\/)messages\/c?(\d+)\/[^/]+$/i); return m ? m[1] : null; };

/** files: Map(path -> text) of the package's json/csv files. Returns { me, convs: [{ id, name, server, kind, messages }] } */
export function parseDiscord(files) {
  let index = {}, user = null;
  const chans = new Map();
  const ch = (id) => { if (!chans.has(id)) chans.set(id, { id, info: null, rows: [] }); return chans.get(id); };
  for (const [path, text] of files) {
    const low = path.toLowerCase();
    try {
      if (/(^|\/)messages\/index\.json$/.test(low)) index = JSON.parse(text) || {};
      else if (/(^|\/)account\/user\.json$/.test(low)) user = JSON.parse(text);
      else if (/\/channel\.json$/.test(low) && idOf(path)) ch(idOf(path)).info = JSON.parse(text);
      else if (/\/messages\.json$/.test(low) && idOf(path)) { const a = JSON.parse(text); if (Array.isArray(a)) ch(idOf(path)).rows.push(...a.map((x) => ({ id: x.ID ?? x.id, ts: x.Timestamp ?? x.timestamp, text: x.Contents ?? x.contents ?? '', att: x.Attachments ?? x.attachments ?? '' }))); }
      else if (/\/messages\.csv$/.test(low) && idOf(path)) {
        const rows = csvRows(text); const h = (rows.shift() || []).map((x) => x.trim().toLowerCase());
        const at = (n) => h.indexOf(n);
        for (const r of rows) ch(idOf(path)).rows.push({ id: r[at('id')], ts: r[at('timestamp')], text: r[at('contents')] || '', att: r[at('attachments')] || '' });
      }
    } catch (e) { /* a broken file: skip it */ }
  }
  const me = user ? user.global_name || user.username || 'Me' : 'Me';
  const convs = [];
  for (const c of chans.values()) {
    if (!c.rows.length) continue;
    const info = c.info || {}; const label = index[c.id];
    const t = +info.type;
    const kind = t === 1 ? 'dm' : t === 3 ? 'group' : info.guild ? 'server' : /^Direct Message/i.test(label || '') ? 'dm' : 'other';
    const server = info.guild ? info.guild.name || '' : '';
    let name = label || '';
    if (info.guild && info.name) name = `${server} › #${info.name}`;
    else if (!name) name = info.name || (kind === 'dm' ? 'Direct Message' : 'Channel') + ' ' + c.id;
    const messages = c.rows.map((r) => {
      const urls = String(r.att || '').split(/\s+/).filter((u) => /^https?:\/\//.test(u));
      return { ts: discordTime(r.ts), from: me, text: r.text || '', sys: false, attachments: urls, mid: String(r.id ?? '') };
    }).filter((m) => m.ts).sort((a, b) => a.ts - b.ts);
    convs.push({ id: c.id, name, server, kind, messages });
  }
  convs.sort((a, b) => (b.messages[b.messages.length - 1]?.ts || 0) - (a.messages[a.messages.length - 1]?.ts || 0));
  return { me, convs };
}

export { chatStats } from './chatstats.js';

/** Rows for the attachment list (CSV). */
export function attachmentRows(convs) {
  const rows = [['date', 'time', 'channel', 'url', 'file name']];
  const p = (n) => String(n).padStart(2, '0');
  for (const c of convs) for (const m of c.messages) for (const u of m.attachments || []) rows.push([`${m.ts.getFullYear()}-${p(m.ts.getMonth() + 1)}-${p(m.ts.getDate())}`, `${p(m.ts.getHours())}:${p(m.ts.getMinutes())}`, c.name, u, decodeURIComponent(u.split('?')[0].split('/').pop() || '')]);
  return rows;
}
