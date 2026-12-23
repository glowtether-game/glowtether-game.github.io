// Gemini history from Google Takeout ("My Activity › Gemini Apps", MyActivity.json or MyActivity.html).
// Takeout has no conversation IDs, so prompts that follow each other within 30 minutes are shown as one session.
import { textOf, expand, parseXml, all, parseDate, ymdhm, toHtml, htmlText } from '../vendor/util.js';
import { table, col, overview, months, hourChart, htmlMd, front, top } from '../vendor/kit.js';
const strip = (t) => t.replace(/^(?:Prompted|Asked|Said|Used|Sent)\s+/i, '').replace(/^Prompt:?\s+/i, '').trim();
const isGem = (r) => /gemini|bard/i.test([r.header, ...(r.products || [])].join(' '));
export function readHtml(t) {
  const out = []; for (const c of all(parseXml(t, { html: true }), 'div')) {
    if (!/\bouter-cell\b/.test(c.attrs.class || '')) continue; const head = all(c, 'p').find((p) => /title/.test(p.attrs.class || '')); const cell = all(c, 'div').find((d) => /content-cell/.test(d.attrs.class || '') && /body-1/.test(d.attrs.class || '') && !/text-right/.test(d.attrs.class || '')); if (!cell) continue;
    const parts = [[]]; for (const k of cell.kids) { if (typeof k !== 'string' && k.name === 'br') parts.push([]); else parts[parts.length - 1].push(k); }
    const tx = parts.map((p) => htmlText(p.map(toHtml).join('')).replace(/\u00a0|\u202f/g, ' ').trim()); const di = tx.findIndex((s, i) => i > 0 && s.length < 60 && /\d{4}/.test(s) && /\d:\d\d/.test(s)); if (di < 0) continue;
    out.push({ header: head ? htmlText(toHtml(head)).trim() : '', title: tx.slice(0, di).join('\n'), time: tx[di].replace(/\s+(JST|[A-Z]{3,4}|GMT[+-]\d+(:\d+)?)$/, ''), safeHtmlItem: [{ html: parts.slice(di + 1).map((p) => p.map(toHtml).join('')).join('<br>') }] });
  } return out;
}
export async function build(list, L) {
  let recs = []; for (const { path, file } of await expand(list, (p) => /(activity|アクティビティ|gemini|actividad|activité|aktivit).*\.(json|html?)$/i.test(p) || /My ?Activity\.(json|html)$/i.test(p))) { const t = await textOf(file); if (/\.json$/i.test(path)) { try { const j = JSON.parse(t); if (Array.isArray(j)) recs.push(...j); } catch (e) { /* skipped */ } } else recs.push(...readHtml(t)); }
  const some = recs.some(isGem); recs = recs.filter((r) => r && r.title && (some ? isGem(r) : r.safeHtmlItem?.length));
  const q = recs.map((r) => ({ prompt: strip(r.title), when: parseDate(r.time), answer: htmlMd((r.safeHtmlItem || []).map((x) => x.html || '').join('\n')), files: [...(r.attachedFiles || []), r.imageFile].filter(Boolean).join(', '), extra: (r.subtitles || []).map((s) => s.name).filter(Boolean).join(', ') })).filter((x) => x.when && !isNaN(x.when)).sort((a, b) => a.when - b.when);
  if (!q.length) return null; const ses = []; for (const x of q) { const s = ses[ses.length - 1]; if (s && x.when - s[s.length - 1].when < 30 * 60000) s.push(x); else ses.push([x]); }
  const md = (s) => s.map((x) => `**${L('You', 'あなた')}** · ${ymdhm(x.when)}\n\n${x.prompt}${x.files ? `\n\n*${L('Files', 'ファイル')}: ${x.files}*` : ''}\n\n**Gemini**\n\n${x.answer || L('*(no answer in the export)*', '*（書き出しに回答がありません）*')}`).join('\n\n---\n\n');
  const items = ses.map((s) => ({ title: s[0].prompt.replace(/\s+/g, ' ').slice(0, 80), file: `${ymdhm(s[0].when).replace(':', '')} ${s[0].prompt.replace(/\s+/g, ' ').slice(0, 50)}`, sub: `${ymdhm(s[0].when)} · ${s.length} ${L('prompts', '件')}`, md: md(s), s })).reverse(); const rows = [...q].reverse();
  const words = rows.flatMap((x) => [...new Set(x.prompt.toLowerCase().match(/[\p{L}][\p{L}'-]{4,}/gu) || [])]);
  return { title: `${q.length} ${L('prompts', '件の質問')}`, q, sections: [
    { kind: 'items', title: L('Sessions', '会話'), items, actions: [[L('Obsidian vault with dates (.zip)', '日付つきで Obsidian 用に（.zip）'), '', (c) => c.zipSave('Gemini history.zip', items.map((i) => [`${i.s[0].when.getFullYear()}/${i.file}.md`, front({ created: i.s[0].when.toISOString(), source: 'Gemini' }) + i.md])), true]] },
    table(L('Prompts', '質問'), [col('when', L('Time', '日時')), col('prompt', L('Prompt', '質問')), col('answer', L('Answer', '回答')), col('files', L('Files', 'ファイル'))], rows),
    overview(L('Overview', 'まとめ'), [[L('Prompts', '質問'), q.length], [L('Sessions', '会話'), ses.length], [L('First', '最初'), ymdhm(q[0].when)], [L('Latest', '最新'), ymdhm(q[q.length - 1].when)]], [{ title: L('Prompts by month', '月ごとの質問'), data: months(q, (x) => x.when) }, hourChart(L('Prompts by hour', '時間帯ごとの質問'), q.map((x) => x.when))], [{ title: L('Frequent words', 'よく使った言葉'), rows: top(words, (w) => w, () => 1, 20) }]),
  ] };
}
