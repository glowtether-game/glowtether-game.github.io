// Reads a Slack workspace export (the zip from Workspace settings › Import/Export data):
//   users.json, channels.json, groups.json (private), mpims.json, dms.json and one folder per channel with YYYY-MM-DD.json day files.
// Files in messages are links that need a Slack sign-in, so only their names are shown.

export function usersMap(users) {
  const m = new Map();
  for (const u of users || []) m.set(u.id, u.profile?.display_name || u.real_name || u.profile?.real_name || u.name || u.id);
  return m;
}

const ENT = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
/** Slack's markup -> plain text: <@U1> -> @Anna, <#C1|general> -> #general, <url|label> -> label (url) */
export function slackText(s, users = new Map(), channels = new Map()) {
  return String(s || '').replace(/<([^<>]+)>/g, (m, inner) => {
    const [a, label] = inner.split('|');
    if (a.startsWith('@')) return '@' + (label || users.get(a.slice(1)) || a.slice(1));
    if (a.startsWith('#')) return '#' + (label || channels.get(a.slice(1)) || a.slice(1));
    if (a.startsWith('!subteam^')) return label || '@team';
    if (a.startsWith('!')) return '@' + (label || a.slice(1).split('^')[0]);
    if (/^mailto:/i.test(a)) return label || a.slice(7);
    if (/^https?:/i.test(a)) return label && label !== a ? `${label} (${a})` : a;
    return m;
  }).replace(/&(amp|lt|gt|quot|#39);/g, (e) => ENT[e]);
}

const SYS = new Set(['channel_join', 'channel_leave', 'channel_topic', 'channel_purpose', 'channel_name', 'channel_archive', 'channel_unarchive', 'group_join', 'group_leave', 'pinned_item', 'bot_add', 'bot_remove']);
export const tsDate = (ts) => (ts ? new Date(Math.round(parseFloat(ts) * 1000)) : null);

/**
 * files: Map(path -> parsed JSON). Returns [{ id, name, kind, messages: [{ ts, from, text, sys, thread, files: [name] }] }]
 */
export function readSlack(files) {
  const byBase = (b) => { for (const [p, v] of files) if (p.split('/').pop() === b && p.split('/').length <= 2) return v; for (const [p, v] of files) if (p.split('/').pop() === b) return v; return null; };
  const users = usersMap(byBase('users.json') || []);
  const lists = [['channel', byBase('channels.json')], ['private', byBase('groups.json')], ['group', byBase('mpims.json')], ['dm', byBase('dms.json')]];
  const chans = new Map(); // folder name -> info
  const chanNames = new Map();
  for (const [kind, arr] of lists) for (const c of arr || []) {
    const folder = c.name || c.id;
    let name = kind === 'dm' ? (c.members || []).map((u) => users.get(u) || u).join(', ') : c.name;
    if (kind === 'group' && c.members) name = c.members.map((u) => users.get(u) || u).join(', ');
    chans.set(folder, { id: c.id, kind, name, archived: !!c.is_archived });
    chanNames.set(c.id, c.name || name);
  }
  // day files: "<folder>/<YYYY-MM-DD>.json" (the zip may also have one top folder)
  const days = new Map();
  for (const [p, v] of files) {
    const segs = p.split('/'); const b = segs.pop();
    if (!/^\d{4}-\d{2}-\d{2}\.json$/.test(b) || !Array.isArray(v)) continue;
    const folder = segs.pop() || '';
    if (!days.has(folder)) days.set(folder, []);
    days.get(folder).push(...v);
  }
  const out = [];
  for (const [folder, raw] of days) {
    const info = chans.get(folder) || { id: folder, kind: 'channel', name: folder };
    const seen = new Set(); const msgs = [];
    for (const m of raw) {
      if (!m || m.type !== 'message' || !m.ts) continue;
      if (seen.has(m.ts)) continue; seen.add(m.ts);
      const from = m.user_profile?.display_name || m.user_profile?.real_name || users.get(m.user) || m.username || m.bot_profile?.name || m.user || '';
      let text = slackText(m.text, users, chanNames);
      for (const a of m.attachments || []) { const s = [a.title, a.text || a.fallback].filter(Boolean).join(' – '); if (s && !text.includes(s)) text += (text ? '\n' : '') + slackText(s, users, chanNames); }
      const reacts = (m.reactions || []).map((r) => `:${r.name}: ${r.count || (r.users || []).length}`);
      if (reacts.length) text += (text ? '\n' : '') + '[' + reacts.join(', ') + ']';
      const sys = SYS.has(m.subtype);
      msgs.push({ ts: tsDate(m.ts), key: m.ts, threadTs: m.thread_ts && m.thread_ts !== m.ts ? m.thread_ts : null, from: sys ? '' : from, text, sys, files: (m.files || []).map((f) => f.name || f.title || 'file').filter(Boolean), replies: m.reply_count || 0 });
    }
    msgs.sort((a, b) => parseFloat(a.key) - parseFloat(b.key));
    // threads: replies right after their first message
    const byParent = new Map(); const tops = [];
    const keys = new Set(msgs.map((m) => m.key));
    for (const m of msgs) { if (m.threadTs && keys.has(m.threadTs)) { if (!byParent.has(m.threadTs)) byParent.set(m.threadTs, []); byParent.get(m.threadTs).push(m); } else tops.push(m); }
    const ordered = [];
    for (const m of tops) { ordered.push(m); for (const r of byParent.get(m.key) || []) ordered.push({ ...r, thread: true, text: '↳ ' + r.text }); }
    const prefix = info.kind === 'channel' ? '#' : info.kind === 'private' ? '🔒 ' : '';
    out.push({ id: info.id, folder, kind: info.kind, name: prefix + (info.name || folder), archived: info.archived, messages: ordered });
  }
  const order = { channel: 0, private: 1, group: 2, dm: 3 };
  return out.filter((c) => c.messages.length).sort((a, b) => order[a.kind] - order[b.kind] || a.name.localeCompare(b.name));
}
