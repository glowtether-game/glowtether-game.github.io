// Subtitles: SRT, WebVTT, YouTube SBV and the dialogue lines of ASS/SSA. Read, shift, stretch, clean and write SRT / VTT / plain text.
import { decodeText, bytesOf, expand, base } from '../vendor/util.js';

/** "01:02:03,456" / "02:03.456" / "0:01:02.34" (ASS centiseconds) -> ms */
export function ms(s) { const m = String(s).trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/); if (!m) return NaN; return ((+(m[1] || 0) * 60 + +m[2]) * 60 + +m[3]) * 1000 + Math.round(+('0.' + m[4]) * 1000); }
const p2 = (n, w = 2) => String(Math.max(0, Math.floor(n))).padStart(w, '0');
export const stamp = (t, sep = ',') => { t = Math.max(0, Math.round(t)); return `${p2(t / 3600000)}:${p2((t / 60000) % 60)}:${p2((t / 1000) % 60)}${sep}${p2(t % 1000, 3)}`; };
export function readSubs(text, name = '') {
  text = text.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const cues = []; let format = 'srt';
  if (/^\[Script Info\]/im.test(text) || /^Dialogue:/m.test(text)) {
    format = 'ass'; const fmt = (text.match(/^\[Events\][\s\S]*?^Format:\s*(.+)$/m) || [, 'Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text'])[1].split(',').map((s) => s.trim().toLowerCase());
    for (const line of text.split('\n')) { if (!/^Dialogue:/.test(line)) continue; const parts = line.slice(9).split(','); const o = {}; fmt.forEach((k, i) => { o[k] = i === fmt.length - 1 ? parts.slice(i).join(',') : parts[i]; }); cues.push({ start: ms(o.start), end: ms(o.end), text: o.text.replace(/\{[^}]*\}/g, '').replace(/\\N/gi, '\n').trim() }); }
  } else {
    if (/^WEBVTT/.test(text)) format = 'vtt'; else if (/^\d+:\d{2}:\d{2}\.\d{3},\d+:\d{2}:\d{2}\.\d{3}/m.test(text)) format = 'sbv';
    for (const block of text.split(/\n{2,}/)) {
      const lines = block.split('\n').filter((l, i) => l.trim() !== '' || i > 0); const i = lines.findIndex((l) => /-->|^\d+:\d{2}:\d{2}\.\d{3},\d+:/.test(l)); if (i < 0) continue;
      const [a, b] = lines[i].includes('-->') ? lines[i].split('-->') : lines[i].split(',');
      const st = ms(a), en = ms(String(b).trim().split(/\s+/)[0]); if (isNaN(st) || isNaN(en)) continue;
      cues.push({ start: st, end: en, text: lines.slice(i + 1).join('\n').trim() });
    }
  }
  cues.sort((x, y) => x.start - y.start);
  return { name, format, cues };
}
/** move every cue by d ms; stretch maps time t -> a*t + b (two-point sync or frame-rate change) */
export const shift = (cues, d) => cues.map((c) => ({ ...c, start: Math.max(0, c.start + d), end: Math.max(0, c.end + d) }));
export const linear = (cues, a, b = 0) => cues.map((c) => ({ ...c, start: Math.max(0, Math.round(c.start * a + b)), end: Math.max(0, Math.round(c.end * a + b)) }));
export function syncPoints(cues, i1, t1, i2, t2) { const s1 = cues[i1].start, s2 = cues[i2].start; if (s2 === s1) return shift(cues, t1 - s1); const a = (t2 - t1) / (s2 - s1); return linear(cues, a, t1 - a * s1); }
/** remove [sound] (sound) ♪ and speaker labels, tags; drop cues that become empty; cut overlaps; keep at least minMs */
export function clean(cues, { hi = true, tags = true, overlaps = true, minMs = 0 } = {}) {
  let out = cues.map((c) => { let t = c.text; if (tags) t = t.replace(/<\/?[^>]+>/g, '').replace(/\{\\[^}]*\}/g, ''); if (hi) t = t.replace(/\[[^\]]*\]|\([^)]*\)|[♪♫]+/g, '').replace(/^[A-Z][A-Z .'-]{1,30}:\s*/gm, '').replace(/^-\s*$/gm, ''); t = t.split('\n').map((l) => l.trim()).filter(Boolean).join('\n'); return { ...c, text: t }; }).filter((c) => c.text);
  if (overlaps) out = out.map((c, i) => (out[i + 1] && c.end > out[i + 1].start ? { ...c, end: Math.max(c.start + 1, out[i + 1].start - 1) } : c));
  if (minMs) out = out.map((c, i) => { const want = c.start + minMs; const lim = out[i + 1] ? out[i + 1].start - 1 : Infinity; return c.end - c.start < minMs ? { ...c, end: Math.min(want, lim) } : c; });
  return out;
}
export const toSrt = (cues) => cues.map((c, i) => `${i + 1}\n${stamp(c.start)} --> ${stamp(c.end)}\n${c.text}\n`).join('\n');
export const toVtt = (cues) => 'WEBVTT\n\n' + cues.map((c) => `${stamp(c.start, '.')} --> ${stamp(c.end, '.')}\n${c.text}\n`).join('\n');
export const toTxt = (cues) => cues.map((c) => c.text.replace(/\n/g, ' ')).join('\n') + '\n';
export async function parse(list) {
  const files = await expand(list, (p) => /\.(srt|vtt|sbv|ass|ssa|sub)$/i.test(p));
  const subs = [];
  for (const { path, file } of files) { const r = readSubs(decodeText(await bytesOf(file)), base(path)); if (r.cues.length) subs.push(r); }
  return subs.length ? subs : null;
}
