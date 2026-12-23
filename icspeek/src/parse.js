// iCalendar files (.ics from Google Calendar, Outlook, iCloud, Teams, booking sites): events and to-dos with start, end, place,
// notes, organizer, attendees, repeat rules and alarms. Times with a time zone name are shown as written (the zone is kept beside them).
import { bytesOf, expand, base, td, toCsv, tally, byCount, byKey } from '../vendor/util.js';

const unesc = (s) => String(s || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1');
/** "20240102T100000Z" / "20240102T100000" + TZID / "20240102" (all-day) */
export function icsTime(v, params = {}) {
  const m = String(v || '').match(/^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d)(\d\d)?(Z)?)?/); if (!m) return null;
  if (!m[4] || params.VALUE === 'DATE') return { date: `${m[1]}-${m[2]}-${m[3]}`, allDay: true, d: new Date(+m[1], m[2] - 1, +m[3]) };
  if (m[7]) { const d = new Date(Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0))); return { d, allDay: false, utc: true, tz: '' }; }
  return { d: new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)), allDay: false, tz: params.TZID || '' };
}
export function duration(s) { const m = String(s || '').match(/^([+-])?P(?:(\d+)W)?(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/); if (!m) return 0; return (m[1] === '-' ? -1 : 1) * ((((+(m[2] || 0) * 7 + +(m[3] || 0)) * 24 + +(m[4] || 0)) * 60 + +(m[5] || 0)) * 60 + +(m[6] || 0)) * 1000; }
export function readIcs(text) {
  const lines = []; for (const l of text.replace(/\r\n?/g, '\n').split('\n')) { if (/^[ \t]/.test(l) && lines.length) lines[lines.length - 1] += l.slice(1); else if (l) lines.push(l); }
  const out = []; const stack = []; let calName = '';
  for (const line of lines) {
    const ci = line.search(/:(?=(?:[^"]*"[^"]*")*[^"]*$)/); if (ci < 0) continue; const head = line.slice(0, ci), val = line.slice(ci + 1);
    const [name, ...ps] = head.split(';'); const N = name.toUpperCase(); const params = Object.fromEntries(ps.map((p) => { const [k, v] = p.split('='); return [k.toUpperCase(), (v || '').replace(/"/g, '')]; }));
    if (N === 'BEGIN') { stack.push({ type: val.toUpperCase(), props: {}, multi: {} }); continue; }
    if (N === 'END') { const c = stack.pop(); if (c && (c.type === 'VEVENT' || c.type === 'VTODO')) out.push(c); else if (c && c.type === 'VALARM' && stack.length) (stack[stack.length - 1].alarms ||= []).push(c.props.TRIGGER?.val || ''); continue; }
    if (!stack.length) continue; const cur = stack[stack.length - 1];
    if (N === 'X-WR-CALNAME' && cur.type === 'VCALENDAR') calName = unesc(val);
    if (N === 'ATTENDEE' || N === 'CATEGORIES' || N === 'EXDATE') (cur.multi[N] ||= []).push({ val, params }); else cur.props[N] = { val, params };
  }
  return { calName, items: out.map((c) => {
    const P = (k) => c.props[k]; const st = icsTime(P('DTSTART')?.val, P('DTSTART')?.params); let en = icsTime(P('DTEND')?.val || P('DUE')?.val, (P('DTEND') || P('DUE'))?.params);
    if (!en && st && P('DURATION')) en = { ...st, d: new Date(+st.d + duration(P('DURATION').val)) };
    const who = (s) => String(s || '').replace(/^mailto:/i, '');
    return { kind: c.type === 'VTODO' ? 'to-do' : 'event', uid: P('UID')?.val || '', title: unesc(P('SUMMARY')?.val) || '(no title)', start: st, end: en, place: unesc(P('LOCATION')?.val), notes: unesc(P('DESCRIPTION')?.val), status: (P('STATUS')?.val || '').toLowerCase(), organizer: P('ORGANIZER') ? P('ORGANIZER').params.CN || who(P('ORGANIZER').val) : '', attendees: (c.multi.ATTENDEE || []).map((a) => a.params.CN || who(a.val)), repeat: P('RRULE')?.val || '', categories: (c.multi.CATEGORIES || []).map((x) => unesc(x.val)).join(', '), url: P('URL')?.val || '', alarms: c.alarms || [], recurrenceId: P('RECURRENCE-ID')?.val || '', transp: P('TRANSP')?.val || '' };
  }) };
}
const FREQ = { DAILY: 'every day', WEEKLY: 'every week', MONTHLY: 'every month', YEARLY: 'every year' };
export const repeatText = (r) => { if (!r) return ''; const o = Object.fromEntries(r.split(';').map((x) => x.split('='))); return [(+o.INTERVAL > 1 ? `every ${o.INTERVAL} ${o.FREQ.toLowerCase().replace(/ly$/, '').replace('dai', 'day')}s` : FREQ[o.FREQ] || o.FREQ), o.BYDAY ? `on ${o.BYDAY}` : '', o.COUNT ? `${o.COUNT} times` : '', o.UNTIL ? `until ${o.UNTIL.slice(0, 4)}-${o.UNTIL.slice(4, 6)}-${o.UNTIL.slice(6, 8)}` : ''].filter(Boolean).join(', '); };
export async function parse(list) {
  const files = await expand(list, (p) => /\.(ics|ical|ifb|icalendar|vcs)$/i.test(p));
  const items = []; const cals = [];
  for (const { path, file } of files) { const r = readIcs(td(await bytesOf(file))); cals.push(r.calName || base(path)); for (const x of r.items) items.push({ ...x, cal: r.calName || base(path).replace(/\.ics$/i, '') }); }
  if (!items.length) return null;
  items.sort((a, b) => (b.start?.d || 0) - (a.start?.d || 0));
  const ev = items.filter((x) => x.kind === 'event' && x.start);
  const hours = ev.filter((x) => !x.start.allDay && x.end).reduce((a, x) => a + Math.max(0, x.end.d - x.start.d) / 3600000, 0);
  return { items, cals, events: ev, todos: items.filter((x) => x.kind === 'to-do'), repeating: items.filter((x) => x.repeat).length, hours: Math.round(hours), perMonth: byKey(tally(ev, (x) => `${x.start.d.getFullYear()}-${String(x.start.d.getMonth() + 1).padStart(2, '0')}`)).slice(-24), places: byCount(tally(ev.filter((x) => x.place), (x) => x.place.split('\n')[0])).slice(0, 15), people: byCount(tally(ev.flatMap((x) => x.attendees), (x) => x)).slice(0, 15), weekdays: [1, 2, 3, 4, 5, 6, 0].map((d) => [['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d], ev.filter((x) => x.start.d.getDay() === d).length]) };
}
const pad = (n) => String(n).padStart(2, '0');
const mdY = (d) => `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`; const hm = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
/** Outlook / Google Calendar CSV import columns */
export function calendarCsv(items) { return toCsv([['Subject', 'Start Date', 'Start Time', 'End Date', 'End Time', 'All Day Event', 'Description', 'Location'], ...items.filter((x) => x.start).map((x) => { const s = x.start.d, e = (x.end || x.start).d; const allEnd = x.start.allDay && x.end ? new Date(+e - 86400000) : e; return [x.title, mdY(s), x.start.allDay ? '' : hm(s), mdY(x.start.allDay ? allEnd : e), x.start.allDay ? '' : hm(e), x.start.allDay ? 'True' : 'False', x.notes, x.place]; })]); }
