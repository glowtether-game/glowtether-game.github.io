// "More statistics" under the chat Summary: most used words, messages by hour, weekday and month.
import { el } from './appkit.js';
import { chatStats } from '../src/chatstats.js';

const CSS = `.sv-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:12px;margin-top:14px}.sv-card{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:12px 14px}
.sv-card h3{margin:0 0 8px;font-size:14px}.sv-words{columns:2;margin:0;padding-left:20px;font-size:13.5px}.sv-words span{color:var(--muted)}`;
function bars(data) {
  const max = Math.max(1, ...data.map((d) => d[1])), w = 560, h = 120, bw = w / data.length;
  const box = el('div'); box.innerHTML = `<svg viewBox="0 0 ${w} ${h + 18}" width="100%">${data.map(([k, v], i) => `<rect x="${i * bw + 1}" y="${h - (v / max) * h}" width="${Math.max(1, bw - 2)}" height="${(v / max) * h}" rx="2" fill="var(--accent)"><title>${k}: ${v}</title></rect>${data.length <= 24 || i % 3 === 0 ? `<text x="${i * bw + bw / 2}" y="${h + 13}" font-size="10" text-anchor="middle" fill="var(--muted)">${k}</text>` : ''}`).join('')}</svg>`;
  return box;
}
export function statsView(t, lang) {
  return (conv) => {
    if (!document.getElementById('svCss')) document.head.append(el('style', { id: 'svCss' }, CSS));
    const s = chatStats(conv.messages.filter((m) => !m.sys), 30);
    const WD = [...Array(7)].map((_, i) => new Intl.DateTimeFormat(lang === 'ja' ? 'ja-JP' : undefined, { weekday: 'short' }).format(new Date(2023, 0, 1 + i)));
    return el('div', { class: 'sv-grid' },
      el('div', { class: 'sv-card' }, el('h3', {}, t('svWords')), el('ol', { class: 'sv-words' }, ...s.words.map(([w, n]) => el('li', {}, w, ' ', el('span', {}, String(n)))))),
      el('div', { class: 'sv-card' }, el('h3', {}, t('svHour')), bars(s.byHour.map((v, h) => [String(h), v]))),
      el('div', { class: 'sv-card' }, el('h3', {}, t('svWeekday')), bars(s.byWeekday.map((v, d) => [WD[d], v]))),
      el('div', { class: 'sv-card' }, el('h3', {}, t('svMonth')), bars(s.byMonth.map(([k, v]) => [k.slice(2), v]))));
  };
}
export const STATS_TEXT = {
  en: { svWords: 'Most used words', svHour: 'Messages by hour of day', svWeekday: 'By day of the week', svMonth: 'By month' },
  ja: { svWords: 'よく使った言葉', svHour: '時間帯ごとのメッセージ', svWeekday: '曜日ごと', svMonth: '月ごと' },
};
