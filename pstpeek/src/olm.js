// Mac Outlook archive (.olm): a zip with one XML file per item, e.g.
//   Accounts/<account>/com.microsoft.__Messages/Inbox/message_00000.xml
//   <emails><email><OPFMessageCopySubject>…</OPFMessageCopySubject><OPFMessageCopySentTime>2024-05-01T09:30:00</OPFMessageCopySentTime>
//     <OPFMessageCopyFromAddresses><emailAddress OPFContactEmailAddressAddress="a@b" OPFContactEmailAddressName="A"/></OPFMessageCopyFromAddresses>
//     <OPFMessageCopyBody>…</OPFMessageCopyBody><OPFMessageCopyHTMLBody>…</OPFMessageCopyHTMLBody>
//     <OPFMessageCopyAttachmentList><messageAttachment OPFAttachmentName="x.pdf" OPFAttachmentURL="…/com.microsoft.__Attachments/…" OPFAttachmentContentType="application/pdf"/></…>
//   </email></emails>
// Contacts: com.microsoft.__Contacts/…/contact_00000.xml, calendar: com.microsoft.__Calendar/…/event_00000.xml (read in a simple way).

const unx = (s) => String(s ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => {
  if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }[e.toLowerCase()];
});
const el = (xml, name) => { const m = xml.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`)); return m ? unx(m[1]) : ''; };
const attrs = (tag) => { const o = {}; const re = /([\w:]+)="([^"]*)"/g; let m; while ((m = re.exec(tag))) o[m[1]] = unx(m[2]); return o; };
const addrs = (xml, name) => { const m = xml.match(new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`)); if (!m) return []; return [...m[1].matchAll(/<emailAddress\b([^>]*)\/?>/g)].map((x) => { const a = attrs(x[1]); return { name: a.OPFContactEmailAddressName || '', addr: a.OPFContactEmailAddressAddress || '' }; }); };
const fmt = (list) => list.map((a) => (a.name && a.addr && a.name !== a.addr ? `${a.name} <${a.addr}>` : a.addr || a.name)).join(', ');
const date = (s) => { if (!s) return null; const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : s + 'Z'); return isNaN(d) ? null : d; };

/** Folder name of an item path: "Accounts/a@b/com.microsoft.__Messages/Inbox/Work/message_1.xml" -> "a@b › Inbox › Work" */
export function folderOf(path) {
  const segs = path.split('/'); segs.pop();
  const i = segs.findIndex((s) => /^com\.microsoft\.__/.test(s));
  const acct = segs[0] === 'Accounts' && segs[1] ? segs[1] : '';
  const rest = i >= 0 ? segs.slice(i + 1) : segs.slice(2);
  const kind = i >= 0 ? segs[i].replace('com.microsoft.__', '') : '';
  return [acct, ...(rest.length ? rest : kind ? [kind] : [])].filter(Boolean).join(' › ');
}

/** One OLM XML file (may hold one or several items) -> mails/contacts/events. getFile(url) -> Promise<Uint8Array> for attachments */
export function readOlmXml(xml, path, getFile) {
  const out = [];
  const folder = folderOf(path);
  for (const m of xml.matchAll(/<email\b[^>]*>([\s\S]*?)<\/email>/g)) {
    const x = m[1];
    const from = addrs(x, 'OPFMessageCopyFromAddresses')[0] || addrs(x, 'OPFMessageCopySenderAddress')[0] || { name: '', addr: '' };
    const atts = [...(x.match(/<OPFMessageCopyAttachmentList\b[^>]*>([\s\S]*?)<\/OPFMessageCopyAttachmentList>/) || ['', ''])[1].matchAll(/<messageAttachment\b([^>]*)\/?>/g)].map((a) => {
      const t = attrs(a[1]); const url = t.OPFAttachmentURL || '';
      return { name: t.OPFAttachmentName || url.split('/').pop() || 'attachment', mime: t.OPFAttachmentContentType || '', size: +t.OPFAttachmentContentFileSize || 0, url, get: () => getFile(url) };
    });
    out.push({ kind: 'mail', id: path + '#' + out.length, folder, cls: 'IPM.Note', subject: el(x, 'OPFMessageCopySubject'), from: from.name || from.addr, fromAddr: from.addr,
      to: fmt(addrs(x, 'OPFMessageCopyToAddresses')) || el(x, 'OPFMessageCopyDisplayTo'), cc: fmt(addrs(x, 'OPFMessageCopyCCAddresses')), bcc: fmt(addrs(x, 'OPFMessageCopyBCCAddresses')),
      date: date(el(x, 'OPFMessageCopySentTime') || el(x, 'OPFMessageCopyReceivedTime')), text: el(x, 'OPFMessageCopyBody'), html: el(x, 'OPFMessageCopyHTMLBody'), messageId: el(x, 'OPFMessageCopyMessageID'), attachments: atts });
  }
  for (const m of xml.matchAll(/<contact\b[^>]*>([\s\S]*?)<\/contact>/g)) {
    const x = m[1];
    const name = [el(x, 'OPFContactCopyFirstName'), el(x, 'OPFContactCopyLastName')].filter(Boolean).join(' ') || el(x, 'OPFContactCopyDisplayName');
    const mails = addrs(x, 'OPFContactCopyEmailAddressList').map((a) => a.addr);
    out.push({ kind: 'contact', id: path + '#c' + out.length, folder, cls: 'IPM.Contact', subject: name, contact: { name, email: mails[0] || '', email2: mails[1] || '', mobile: el(x, 'OPFContactCopyCellPhone'), business: el(x, 'OPFContactCopyBusinessPhone'), home: el(x, 'OPFContactCopyHomePhone'), company: el(x, 'OPFContactCopyBusinessCompany'), title: el(x, 'OPFContactCopyBusinessTitle'), address: '', note: el(x, 'OPFContactCopyNotesPlain') } });
  }
  for (const m of xml.matchAll(/<appointment\b[^>]*>([\s\S]*?)<\/appointment>/g)) {
    const x = m[1];
    out.push({ kind: 'event', id: path + '#e' + out.length, folder, cls: 'IPM.Appointment', subject: el(x, 'OPFCalendarEventCopySummary'), text: el(x, 'OPFCalendarEventCopyDescriptionPlain'),
      event: { start: date(el(x, 'OPFCalendarEventCopyStartTime')), end: date(el(x, 'OPFCalendarEventCopyEndTime')), location: el(x, 'OPFCalendarEventCopyLocation') } });
  }
  return out;
}
