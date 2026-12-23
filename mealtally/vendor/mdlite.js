// A small, safe Markdown -> HTML converter for chat text (ChatGPT / Claude answers).
// Everything is escaped first; only the structures below become tags. The result is sanitized again by the viewer.
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function inline(s) {
  // s is raw text; code spans first so their content is not touched
  const parts = String(s).split(/(`[^`\n]+`)/g);
  return parts.map((p, i) => {
    if (i % 2 === 1) return '<code>' + esc(p.slice(1, -1)) + '</code>';
    let x = esc(p);
    x = x.replace(/!\[([^\]]*)\]\((att:[^)\s]+)\)/g, (m, alt, src) => `<img alt="${alt}" src="${src}">`);
    x = x.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (m, t, u) => `<a href="${u}">${t}</a>`);
    x = x.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, (m, a, u) => `${a}<a href="${u}">${u}</a>`);
    x = x.replace(/\*\*([^*\n]+)\*\*/g, '<b>$1</b>').replace(/__([^_\n]+)__/g, '<b>$1</b>');
    x = x.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<i>$2</i>').replace(/(^|[^_\w])_([^_\n]+)_(?!\w)/g, '$1<i>$2</i>');
    x = x.replace(/~~([^~\n]+)~~/g, '<s>$1</s>');
    return x;
  }).join('');
}

/** Returns { html, code: [{ lang, text }] } */
export function mdToHtml(md) {
  const lines = String(md ?? '').replace(/\r\n?/g, '\n').split('\n');
  const out = [], code = [];
  let i = 0, para = [];
  const flush = () => { if (para.length) { out.push('<p>' + para.map(inline).join('<br>') + '</p>'); para = []; } };
  while (i < lines.length) {
    const l = lines[i];
    const fence = l.match(/^\s*(```+|~~~+)\s*([\w+#.-]*)/);
    if (fence) {
      flush();
      const mark = fence[1], lang = fence[2] || '', body = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith(mark)) body.push(lines[i++]);
      i++;
      code.push({ lang, text: body.join('\n') });
      out.push(`<pre><code>${esc(body.join('\n'))}</code></pre>`);
      continue;
    }
    if (!l.trim()) { flush(); i++; continue; }
    const h = l.match(/^(#{1,6})\s+(.*)$/);
    if (h) { flush(); const lv = Math.min(6, h[1].length + 2); out.push(`<h${lv}>${inline(h[2])}</h${lv}>`); i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { flush(); out.push('<hr>'); i++; continue; }
    if (/^\s*>/.test(l)) { flush(); const q = []; while (i < lines.length && /^\s*>/.test(lines[i])) q.push(lines[i++].replace(/^\s*>\s?/, '')); out.push('<blockquote>' + q.map(inline).join('<br>') + '</blockquote>'); continue; }
    if (/^\s*\|.*\|\s*$/.test(l) && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      flush();
      const row = (s) => s.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = row(l); i += 2; const rows = [];
      while (i < lines.length && /^\s*\|.*\|\s*$/.test(lines[i])) rows.push(row(lines[i++]));
      out.push('<table><tr>' + head.map((c) => `<th>${inline(c)}</th>`).join('') + '</tr>' + rows.map((r) => '<tr>' + r.map((c) => `<td>${inline(c)}</td>`).join('') + '</tr>').join('') + '</table>');
      continue;
    }
    const li = l.match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
    if (li) {
      flush();
      const ordered = /\d/.test(li[2]); const items = [];
      while (i < lines.length) {
        const m = lines[i].match(/^(\s*)([-*+]|\d+[.)])\s+(.*)$/);
        if (m) { items.push({ d: m[1].length, t: m[3] }); i++; continue; }
        if (lines[i].trim() && /^\s{2,}/.test(lines[i]) && items.length) { items[items.length - 1].t += '\n' + lines[i].trim(); i++; continue; }
        break;
      }
      const base = Math.min(...items.map((x) => x.d));
      const tag = ordered ? 'ol' : 'ul';
      let html = `<${tag}>`, depth = 0;
      for (const it of items) {
        const d = it.d > base + 1 ? 1 : 0;
        while (depth < d) { html += '<ul>'; depth++; }
        while (depth > d) { html += '</ul>'; depth--; }
        html += '<li>' + it.t.split('\n').map(inline).join('<br>') + '</li>';
      }
      while (depth > 0) { html += '</ul>'; depth--; }
      out.push(html + `</${tag}>`);
      continue;
    }
    para.push(l); i++;
  }
  flush();
  return { html: out.join('\n'), code };
}

export const _esc = esc;
