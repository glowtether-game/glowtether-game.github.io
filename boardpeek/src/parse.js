// Trello board "Export as JSON": { name, lists[], cards[], checklists[], labels[], members[], actions[] (comments) }.
import { textOf, expand, tally, byCount, parseDate } from '../vendor/util.js';

export function readBoard(j) {
  if (!j || !Array.isArray(j.cards) || !Array.isArray(j.lists)) return null;
  const members = Object.fromEntries((j.members || []).map((m) => [m.id, m.fullName || m.username]));
  const checklists = {}; for (const c of j.checklists || []) (checklists[c.idCard] ||= []).push(c);
  const comments = {}; for (const a of j.actions || []) if (a.type === 'commentCard') (comments[a.data?.card?.id] ||= []).push({ who: a.memberCreator?.fullName || '', time: parseDate(a.date), text: a.data?.text || '' });
  const listName = Object.fromEntries(j.lists.map((l) => [l.id, l.name]));
  const cards = j.cards.map((c) => {
    const cls = checklists[c.id] || []; const items = cls.flatMap((x) => x.checkItems || []);
    return { id: c.id, title: c.name, desc: c.desc || '', list: listName[c.idList] || '', listId: c.idList, closed: !!c.closed, due: parseDate(c.due), done: !!c.dueComplete, labels: (c.labels || []).map((l) => l.name || l.color), members: (c.idMembers || []).map((id) => members[id]).filter(Boolean), last: parseDate(c.dateLastActivity), url: c.shortUrl || c.url || '', pos: c.pos,
      checklists: cls.map((x) => ({ name: x.name, items: (x.checkItems || []).sort((a, b) => a.pos - b.pos).map((i) => ({ name: i.name, done: i.state === 'complete' })) })), checked: items.filter((i) => i.state === 'complete').length, checks: items.length,
      attachments: (c.attachments || []).map((a) => ({ name: a.name, url: a.url })), comments: (comments[c.id] || []).sort((a, b) => (a.time || 0) - (b.time || 0)) };
  });
  const lists = j.lists.slice().sort((a, b) => a.pos - b.pos).map((l) => ({ id: l.id, title: l.name, closed: !!l.closed, cards: cards.filter((c) => c.listId === l.id && !c.closed).sort((a, b) => a.pos - b.pos) }));
  return { name: j.name || 'Trello', url: j.shortUrl || j.url || '', lists, cards, archived: cards.filter((c) => c.closed), labels: byCount(tally(cards.flatMap((c) => c.labels), (x) => x)), people: byCount(tally(cards.flatMap((c) => c.members), (x) => x)), overdue: cards.filter((c) => c.due && !c.done && !c.closed && c.due < new Date()) };
}
export function cardMd(c) {
  const out = [];
  if (c.desc) out.push(c.desc);
  for (const cl of c.checklists) out.push(`### ${cl.name}\n\n` + cl.items.map((i) => `- [${i.done ? 'x' : ' '}] ${i.name}`).join('\n'));
  if (c.attachments.length) out.push('### Attachments\n\n' + c.attachments.map((a) => `- [${a.name}](${a.url})`).join('\n'));
  if (c.comments.length) out.push('### Comments\n\n' + c.comments.map((m) => `**${m.who}** (${m.time ? m.time.toISOString().slice(0, 16).replace('T', ' ') : ''}): ${m.text}`).join('\n\n'));
  return out.join('\n\n');
}
export async function parse(list) {
  const files = await expand(list, (p) => /\.json$/i.test(p));
  const boards = [];
  for (const { file } of files) { try { const b = readBoard(JSON.parse(await textOf(file))); if (b) boards.push(b); } catch (e) {} }
  return boards.length ? boards : null;
}
