// Reads the ChatGPT and Claude data exports (conversations.json) into a simple list of conversations.
// ChatGPT: [{ title, create_time, update_time, mapping: { id: { message, parent, children } }, current_node, ... }]
// Claude:  [{ uuid, name, created_at, updated_at, chat_messages: [{ sender, text, content: [...], created_at, attachments, files }] }]
// Nothing here touches the network or the DOM.
import { mdToHtml, _esc as esc } from './mdlite.js';

export function detect(data) {
  if (!Array.isArray(data) || !data.length) return null;
  const x = data.find((c) => c && typeof c === 'object');
  if (!x) return null;
  if (x.mapping && typeof x.mapping === 'object') return 'chatgpt';
  if (Array.isArray(x.chat_messages)) return 'claude';
  return null;
}

const sec = (v) => (typeof v === 'number' && v > 0 ? new Date(v * 1000) : null);
const iso = (v) => { if (!v) return null; const d = new Date(v); return isNaN(d) ? null : d; };

/** The messages shown in ChatGPT: follow current_node up to the root (other branches are edits/regenerations). */
function chatgptPath(c) {
  const map = c.mapping || {};
  let node = c.current_node && map[c.current_node] ? c.current_node : null;
  if (!node) { // no current node: take the newest leaf
    let best = null, bt = -1;
    for (const [id, n] of Object.entries(map)) if (!n.children || !n.children.length) { const t = n.message?.create_time || 0; if (t >= bt) { bt = t; best = id; } }
    node = best;
  }
  const path = []; const seen = new Set();
  while (node && map[node] && !seen.has(node)) { seen.add(node); path.push(map[node]); node = map[node].parent; }
  return path.reverse();
}

function chatgptMessage(m) {
  if (!m || !m.author) return null;
  const role = m.author.role;
  const meta = m.metadata || {};
  if (meta.is_visually_hidden_from_conversation) return null;
  if (role === 'system') return null;
  const c = m.content || {};
  const ct = c.content_type;
  let text = '', images = [], kind = role;
  if (ct === 'text' || ct === 'multimodal_text') {
    for (const p of c.parts || []) {
      if (typeof p === 'string') text += (text && p ? '\n\n' : '') + p;
      else if (p && (p.content_type === 'image_asset_pointer' || p.asset_pointer)) images.push(String(p.asset_pointer || '').replace(/^[a-z-]+:\/\//, ''));
      else if (p && p.content_type === 'audio_transcription' && p.text) text += (text ? '\n\n' : '') + p.text;
    }
  } else if (ct === 'code') { text = '```' + (c.language && c.language !== 'unknown' ? c.language : '') + '\n' + (c.text || '') + '\n```'; kind = 'tool'; }
  else if (ct === 'execution_output') { text = '```\n' + (c.text || '') + '\n```'; kind = 'tool'; }
  else if (ct === 'tether_quote') { text = `> ${c.title || ''}\n> ${c.url || ''}\n\n${c.text || ''}`; kind = 'tool'; }
  else if (ct === 'tether_browsing_display') { text = c.result || c.summary || ''; kind = 'tool'; }
  else if (ct === 'thoughts') { text = (c.thoughts || []).map((x) => (x.summary ? `**${x.summary}**\n` : '') + (x.content || '')).join('\n\n'); kind = 'thinking'; }
  else if (ct === 'reasoning_recap') { text = c.content || ''; kind = 'thinking'; }
  else if (ct === 'user_editable_context' || ct === 'model_editable_context') return null;
  else if (typeof c.text === 'string') text = c.text;
  else if (Array.isArray(c.parts)) text = c.parts.filter((p) => typeof p === 'string').join('\n\n');
  if (role === 'tool' && kind === 'tool' && !text && !images.length) return null;
  if (role === 'tool') kind = 'tool';
  const files = (meta.attachments || []).map((a) => ({ id: a.id || '', name: a.name || a.id || 'file' }));
  if (!text.trim() && !images.length && !files.length) return null;
  return { role: kind, ts: sec(m.create_time), text, images, files, model: meta.model_slug || '' };
}

export function chatgptConvs(data) {
  return data.filter((c) => c && c.mapping).map((c, k) => {
    const msgs = chatgptPath(c).map((n) => chatgptMessage(n.message)).filter(Boolean);
    const model = c.default_model_slug || (msgs.find((m) => m.model) || {}).model || '';
    return { id: c.conversation_id || c.id || 'chatgpt-' + k, source: 'ChatGPT', title: c.title || '', created: sec(c.create_time), updated: sec(c.update_time), archived: !!c.is_archived, model, gizmo: c.gizmo_id || '', msgs };
  }).filter((c) => c.msgs.length);
}

function claudeText(m) {
  // Newer exports have content blocks; older ones only "text". Prefer the blocks when present.
  const blocks = Array.isArray(m.content) ? m.content : [];
  if (!blocks.length) return m.text || '';
  const out = [];
  for (const b of blocks) {
    if (!b) continue;
    if (b.type === 'text' && b.text) out.push(b.text);
    else if (b.type === 'thinking' && b.thinking) out.push('> ' + b.thinking.split('\n').join('\n> '));
    else if (b.type === 'tool_use' && b.input) {
      const inp = b.input;
      if (typeof inp.content === 'string' && (inp.title || inp.type || inp.language)) out.push(`**${inp.title || b.name || 'Artifact'}**\n\n\`\`\`${inp.language || ''}\n${inp.content}\n\`\`\``);
      else if (inp.query) out.push(`*${b.name || 'tool'}: ${inp.query}*`);
    }
  }
  return out.join('\n\n') || m.text || '';
}

export function claudeConvs(data) {
  return data.filter((c) => c && Array.isArray(c.chat_messages)).map((c, k) => {
    const msgs = c.chat_messages.map((m) => {
      const role = m.sender === 'human' ? 'user' : m.sender === 'assistant' ? 'assistant' : 'tool';
      const files = [...(m.attachments || []).map((a) => ({ name: a.file_name || 'attachment', content: a.extracted_content || '' })), ...(m.files || []).map((f) => ({ name: f.file_name || 'file' }))];
      const text = claudeText(m);
      if (!text.trim() && !files.length) return null;
      return { role, ts: iso(m.created_at), text, images: [], files };
    }).filter(Boolean);
    return { id: c.uuid || 'claude-' + k, source: 'Claude', title: c.name || '', created: iso(c.created_at), updated: iso(c.updated_at), archived: false, model: '', msgs };
  }).filter((c) => c.msgs.length);
}

export function readExport(data) {
  const k = detect(data);
  if (k === 'chatgpt') return chatgptConvs(data);
  if (k === 'claude') return claudeConvs(data);
  return [];
}

const EXT = { python: 'py', py: 'py', javascript: 'js', js: 'js', typescript: 'ts', ts: 'ts', html: 'html', css: 'css', json: 'json', bash: 'sh', sh: 'sh', shell: 'sh', sql: 'sql', java: 'java', c: 'c', cpp: 'cpp', 'c++': 'cpp', csharp: 'cs', cs: 'cs', go: 'go', rust: 'rs', ruby: 'rb', php: 'php', swift: 'swift', kotlin: 'kt', xml: 'xml', yaml: 'yml', yml: 'yml', markdown: 'md', md: 'md', powershell: 'ps1', r: 'r', vba: 'bas', jsx: 'jsx', tsx: 'tsx' };
export const extFor = (lang) => EXT[String(lang || '').toLowerCase()] || 'txt';

const ROLE = { user: 'You', assistant: null, tool: 'Tool', thinking: 'Thinking' };
const pad = (n) => String(n).padStart(2, '0');
const stamp = (d) => (d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}` : '');

/**
 * Turns one conversation into a note for the shared notes viewer.
 * findImage(assetId) -> { name, blob } | null   (pictures that are inside the export zip)
 */
export function toNote(conv, findImage = () => null) {
  const parts = [], attachments = [], texts = [];
  let codeN = 0;
  for (const m of conv.msgs) {
    const who = ROLE[m.role] || (m.role === 'assistant' ? conv.source : m.role);
    parts.push(`<h3>${esc(who)}${m.ts ? ` <small>${stamp(m.ts)}</small>` : ''}</h3>`);
    const { html, code } = mdToHtml(m.text);
    let body = html;
    for (const id of m.images) {
      const f = findImage(id);
      if (f) { const ref = 'img/' + f.name; if (!attachments.some((a) => a.ref === ref)) attachments.push({ name: f.name, mime: f.mime || 'image/png', ref, inline: true, blob: f.blob }); body += `<p><img alt="${esc(f.name)}" src="att:${esc(ref)}"></p>`; }
      else body += `<p><i>[picture: ${esc(id)} – not in this export]</i></p>`;
    }
    for (const f of m.files) body += `<p>📎 ${esc(f.name)}</p>`;
    if (m.role === 'assistant') for (const c of code) { codeN++; const name = `code-${codeN}.${extFor(c.lang)}`; const text = c.text; attachments.push({ name, mime: 'text/plain', ref: 'code/' + name, inline: false, blob: async () => new Blob([text], { type: 'text/plain' }) }); }
    parts.push(body);
    texts.push(m.text);
  }
  const tags = [conv.source];
  if (conv.model) tags.push(conv.model);
  return { id: conv.source + ':' + conv.id, title: conv.title || texts[0]?.slice(0, 60) || '', html: parts.join('\n'), text: texts.join('\n'), created: conv.created, updated: conv.updated || conv.created,
    tags, pinned: false, archived: conv.archived, trashed: false, color: '', attachments, count: conv.msgs.length };
}

/** "file-service://file-AbC" / "sediment://file_0000abc" -> the file in the export whose name starts with that id */
export function matchAsset(id, names) {
  if (!id) return null;
  const want = id.replace(/^.*\/\//, '').toLowerCase();
  for (const n of names) { const b = n.split('/').pop().toLowerCase(); if (b === want || b.startsWith(want + '-') || b.startsWith(want + '.') || b.startsWith(want + '_')) return n; }
  return null;
}

/** Month folder name for saving ("2024-05") */
export const monthOf = (d) => (d ? `${d.getFullYear()}-${pad(d.getMonth() + 1)}` : 'no-date');
