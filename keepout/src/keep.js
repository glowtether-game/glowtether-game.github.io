// Google Keep notes from Google Takeout (Keep/*.json) -> notes for the notes viewer. No DOM: tested in Node.

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const usec = (v) => (v ? new Date(Math.floor(+v / 1000)) : null);
const linkify = (s) => esc(s).replace(/https?:\/\/[^\s<>"]+/g, (u) => `<a href="${u}">${u}</a>`);

export const KEEP_COLORS = { RED: '#f28b82', ORANGE: '#fbbc04', YELLOW: '#fff475', GREEN: '#ccff90', TEAL: '#a7ffeb', BLUE: '#cbf0f8', CERULEAN: '#aecbfa', DARK_BLUE: '#aecbfa', PURPLE: '#d7aefb', PINK: '#fdcfe8', BROWN: '#e6c9a8', GRAY: '#e8eaed' };

/** One Keep JSON object -> note (attachments as names; the app turns them into files). */
export function keepNote(o, id) {
  const parts = [];
  if (o.textContent) parts.push(o.textContent.split(/\n/).map((l) => (l ? `<p>${linkify(l)}</p>` : '<p><br></p>')).join(''));
  if (Array.isArray(o.listContent) && o.listContent.length) parts.push('<ul>' + o.listContent.map((x) => `<li><input type="checkbox"${x.isChecked ? ' checked' : ''}> ${linkify(x.text)}</li>`).join('') + '</ul>');
  for (const a of o.attachments || []) if (/^image\//.test(a.mimetype || '')) parts.push(`<p><img src="att:${esc(a.filePath)}" alt="${esc(a.filePath)}"></p>`);
  if (Array.isArray(o.annotations) && o.annotations.length) parts.push('<ul>' + o.annotations.filter((a) => a.url).map((a) => `<li><a href="${esc(a.url)}">${esc(a.title || a.url)}</a></li>`).join('') + '</ul>');
  const text = [o.textContent || '', ...(o.listContent || []).map((x) => x.text)].join('\n');
  return {
    id, title: o.title || '', html: parts.join(''), text,
    created: usec(o.createdTimestampUsec), updated: usec(o.userEditedTimestampUsec),
    tags: (o.labels || []).map((l) => l.name).filter(Boolean), pinned: !!o.isPinned, archived: !!o.isArchived, trashed: !!o.isTrashed,
    color: o.color && o.color !== 'DEFAULT' ? o.color : '', files: (o.attachments || []).map((a) => ({ path: a.filePath, mime: a.mimetype || '' })),
  };
}

/** Is this JSON a Keep note? */
export const isKeep = (o) => o && typeof o === 'object' && ('textContent' in o || 'listContent' in o) && ('userEditedTimestampUsec' in o || 'createdTimestampUsec' in o);
