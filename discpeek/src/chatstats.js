// Word and time statistics of a chat (LINE, Discord). No DOM: tested in Node.

/** Word and time stats over messages: top words (3+ letters), by hour, by weekday, by month. */
export function chatStats(messages, top = 20) {
  const words = new Map(), byHour = new Array(24).fill(0), byWeekday = new Array(7).fill(0), byMonth = new Map();
  for (const m of messages) {
    if (m.ts) { byHour[m.ts.getHours()]++; byWeekday[m.ts.getDay()]++; const k = `${m.ts.getFullYear()}-${String(m.ts.getMonth() + 1).padStart(2, '0')}`; byMonth.set(k, (byMonth.get(k) || 0) + 1); }
    for (const w of String(m.text || '').toLowerCase().replace(/https?:\/\/\S+/g, ' ').match(/[\p{L}\p{N}']{3,}/gu) || []) words.set(w, (words.get(w) || 0) + 1);
  }
  return { words: [...words].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, top), byHour, byWeekday, byMonth: [...byMonth].sort() };
}

