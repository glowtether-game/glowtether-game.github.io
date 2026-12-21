import { startChatApp, SHELL_TEXT } from './vendor/chatapp.js';
import { mediaKind } from './vendor/chatview.js';
import { LANG } from './vendor/appkit.js';
import { Scanner, build, b64bytes, dur } from './src/smsxml.js';

const VERSION = '1.0.0';
const T = {
  en: { ...SHELL_TEXT.en,
    drop: 'Drop your sms-….xml or calls-….xml backup here', sub: 'Your Android texts, MMS photos and call log, as chats on your PC. Large backups are fine. Everything stays on this PC.',
    chooseFile: 'Choose the XML files', hint: 'The backup is made by the Android app “SMS Backup & Restore” (Back up › Messages and Call logs). Copy the .xml files to your PC, or download them from your Google Drive or Dropbox.',
    tag: 'Choose the messages file and the calls file together to see both. Contacts with two number styles (+1… and without) are joined.',
    none: 'No messages or calls were found. Choose the sms-….xml or calls-….xml file made by SMS Backup & Restore.', nChats: '{n} chats', me: 'Me', callLog: '📞 Call log',
    cIn: 'Incoming call', cOut: 'Outgoing call', cMissed: 'Missed call', cVoice: 'Voicemail', cRejected: 'Rejected call', cBlocked: 'Blocked call', readingMb: 'Reading… {n} MB',
    cvExpCsvSub: 'Date, time, name, message, files (for the call log: a table of every call)',
    proTitle: 'Textkeep full version', proBody: 'Save a chat as a web page with its MMS photos, as text or as a table for Excel (the call log as a call table), save every chat at once, all photos, and print or save as PDF.',
  },
  ja: { ...SHELL_TEXT.ja,
    drop: 'sms-….xml か calls-….xml のバックアップをここにドラッグ', sub: 'Android のショートメッセージ・MMS の写真・通話履歴を、トークの形でパソコンで読めます。大きなバックアップでも大丈夫です。すべてこの PC の中で動きます。',
    chooseFile: 'XML ファイルを選ぶ', hint: 'Android のアプリ「SMS Backup & Restore」で作ったバックアップです（バックアップ › メッセージと通話履歴）。.xml をパソコンにコピーするか、Google ドライブや Dropbox からダウンロードしてください。',
    tag: 'メッセージと通話のファイルを一緒に選ぶと両方見られます。+81… の番号と 0… の番号の同じ相手は 1 つにまとめます。',
    none: 'メッセージも通話も見つかりませんでした。SMS Backup & Restore で作った sms-….xml か calls-….xml を選んでください。', nChats: '{n} 件のトーク', me: '自分', callLog: '📞 通話履歴',
    cIn: '着信', cOut: '発信', cMissed: '不在着信', cVoice: '留守番電話', cRejected: '拒否した着信', cBlocked: 'ブロックした着信', readingMb: '読み込み中… {n} MB',
    cvExpCsvSub: '日付・時刻・名前・メッセージ・ファイル（通話履歴では、すべての通話の表）',
    proTitle: 'Textkeep 完全版', proBody: 'トークを MMS の写真つきの Web ページ・テキスト・Excel 用の表で保存（通話履歴は通話の表に）、すべてのトークをまとめて保存、写真の一括保存、印刷や PDF での保存ができます。',
  },
};
const tt = (k) => (T[LANG] || T.en)[k] || T.en[k];

async function parse(list, busy, t) {
  const records = [];
  for (const { file, path } of list) {
    if (!/\.xml$/i.test(path)) continue;
    const s = new Scanner(); let bytes = 0, last = 0;
    const r = file.stream().getReader(); const dec = new TextDecoder();
    for (;;) {
      const { value, done } = await r.read();
      if (done) { records.push(...s.push(dec.decode())); break; }
      bytes += value.length; records.push(...s.push(dec.decode(value, { stream: true })));
      if (bytes - last > 8e6) { last = bytes; busy(t('readingMb', { n: Math.round(bytes / 1e6) }), bytes / file.size); await new Promise((res) => setTimeout(res, 0)); }
    }
  }
  const { convs, calls } = build(records, { me: tt('me'), call: { in: tt('cIn'), out: tt('cOut'), missed: tt('cMissed'), voicemail: tt('cVoice'), rejected: tt('cRejected'), blocked: tt('cBlocked') } });
  const out = convs.map((c) => ({ id: c.id, name: c.name, me: tt('me'), messages: c.messages.map((m) => ({ ts: m.ts, from: m.from, text: m.text, sys: false,
    media: m.files.map((f) => ({ name: f.name, kind: mediaKind(f.name), blob: async () => new Blob([b64bytes(f.data)], { type: f.ct }) })) })) }));
  if (calls.length) out.push({ id: 'calls', name: tt('callLog'), me: '', messages: calls.map((c) => ({ ts: c.ts, from: c.who, text: `${c.label}${c.seconds ? ' · ' + dur(c.seconds) : ''}${c.number && c.number !== c.who ? ' · ' + c.number : ''}`, sys: false, media: [] })) });
  return out;
}

startChatApp({ key: 'textkeep', name: 'Textkeep', storeId: '', sku: 'textkeep_full', version: VERSION, live: false, T, parse });
