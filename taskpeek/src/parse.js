// Task exports: Google Tasks (Takeout "Tasks/Tasks.json") and Todoist project CSV (TYPE, CONTENT, DESCRIPTION, PRIORITY, INDENT, DATE…).
// Lists with open and done tasks, subtasks, due dates and notes; Markdown checklists and a Todoist-format CSV.
import { textOf, csvObjects, expand, base, toCsv, tally, byCount, parseDate } from '../vendor/util.js';

export function readGoogle(j) {
  const lists = (j.items || []).filter((l) => l.kind === 'tasks#tasks' || Array.isArray(l.items)).map((l) => ({ name: l.title || 'Tasks', src: 'Google Tasks', tasks: (l.items || []).filter((x) => !x.deleted).map((x) => ({ id: x.id, title: x.title || '', notes: x.notes || '', done: x.status === 'completed', due: x.due ? parseDate(x.due) : null, completed: x.completed ? parseDate(x.completed) : null, updated: parseDate(x.updated), parent: x.parent || null, pos: x.position || '', links: (x.links || []).map((k) => k.link) })) }));
  for (const l of lists) { const byId = Object.fromEntries(l.tasks.map((x) => [x.id, x])); for (const x of l.tasks) x.level = x.parent && byId[x.parent] ? 1 : 0; l.tasks.sort((a, b) => ((a.parent ? byId[a.parent]?.pos || '' : a.pos) + (a.parent ? a.pos : '')).localeCompare((b.parent ? byId[b.parent]?.pos || '' : b.pos) + (b.parent ? b.pos : ''))); }
  return lists;
}
export function readTodoist(text, name) {
  const { rows } = csvObjects(text, ['TYPE', 'CONTENT']); let section = '';
  const tasks = [];
  for (const r of rows) { if (r.TYPE === 'section') { section = r.CONTENT; continue; } if (r.TYPE === 'note' && tasks.length) { tasks[tasks.length - 1].notes += (tasks[tasks.length - 1].notes ? '\n' : '') + r.CONTENT; continue; } if (r.TYPE !== 'task') continue; tasks.push({ id: String(tasks.length), title: r.CONTENT, notes: r.DESCRIPTION || '', done: false, due: r.DATE ? parseDate(r.DATE) : null, dueText: r.DATE || '', priority: 5 - (+r.PRIORITY || 4), level: Math.max(0, (+r.INDENT || 1) - 1), section, responsible: r.RESPONSIBLE || '', links: [] }); }
  return [{ name, src: 'Todoist', tasks }];
}
export async function parse(list) {
  const files = await expand(list, (p) => /\.(json|csv)$/i.test(p));
  const lists = [];
  for (const { path, file } of files) { const t = await textOf(file); if (/\.json$/i.test(path)) { try { const j = JSON.parse(t); if ((j.kind === 'tasks#taskLists' || j.kind == null) && Array.isArray(j.items)) lists.push(...readGoogle(j)); } catch (e) {} } else if (/^\ufeff?TYPE,CONTENT/.test(t)) lists.push(...readTodoist(t, base(path).replace(/\.csv$/i, '').replace(/ \[\d+\]$/, ''))); }
  if (!lists.length) return null;
  const all = lists.flatMap((l) => l.tasks.map((x) => ({ ...x, list: l.name, src: l.src })));
  const now = new Date();
  return { lists, all, open: all.filter((x) => !x.done), done: all.filter((x) => x.done), overdue: all.filter((x) => !x.done && x.due && x.due < now), perList: lists.map((l) => [l.name, l.tasks.filter((x) => !x.done).length]), sources: byCount(tally(all, (x) => x.src)) };
}
export const listMd = (l) => `# ${l.name}\n\n` + l.tasks.map((x) => `${'  '.repeat(x.level || 0)}- [${x.done ? 'x' : ' '}] ${x.title}${x.due ? ` 📅 ${x.due.toISOString().slice(0, 10)}` : ''}${x.notes ? '\n' + x.notes.split('\n').map((n) => '  '.repeat((x.level || 0) + 1) + n).join('\n') : ''}`).join('\n') + '\n';
/** Todoist "Import from CSV" template */
export const todoistCsv = (l) => toCsv([['TYPE', 'CONTENT', 'DESCRIPTION', 'PRIORITY', 'INDENT', 'AUTHOR', 'RESPONSIBLE', 'DATE', 'DATE_LANG', 'TIMEZONE'], ...l.tasks.filter((x) => !x.done).map((x) => ['task', x.title, x.notes, String(x.priority ? 5 - x.priority : 4), String((x.level || 0) + 1), '', '', x.due ? x.due.toISOString().slice(0, 10) : '', 'en', ''])]);
