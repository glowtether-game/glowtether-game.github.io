import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
const T = {
  en: { drop: 'Drop your Google Takeout “Voice” here (zip or folder)', sub: 'Read your Google Voice texts as conversations, and list every call and voicemail with its transcript. Save them for Excel or as web pages.', hint: 'takeout.google.com › choose only “Voice” › Export. Open the zip itself, or the folder after unzipping.', tag: 'Voicemail audio stays in the Takeout folder; transcripts are shown here.', texts: 'Texts', calls: 'Calls', vm: 'Voicemails', talk: 'Minutes on calls', perMonth: 'Texts and calls by month', kinds: 'Calls by kind', people: 'Most contact', kind: 'Kind', who: 'Who', number: 'Number', when: 'When', secs: 'Length (s)', transcript: 'Transcript',
    freeNote: 'Free version: read every conversation and call, save one conversation at a time and up to 100 rows of a table. The full version saves everything at once.', proTitle: 'Voicekeep full version', proBody: 'Save every conversation at once as web pages, every text as CSV, and the whole call log and voicemail transcripts for Excel.' },
  ja: { drop: 'Google Takeout の「Voice」をここにドラッグ（zip かフォルダー）', sub: 'Google Voice の SMS を会話の形で読み、通話と留守番電話を文字起こしつきで一覧にします。Excel 用や Web ページで保存できます。', hint: 'takeout.google.com ›「Voice」だけを選ぶ › エクスポート。zip のままでも、展開したフォルダーでも開けます。', tag: '留守番電話の音声は Takeout のフォルダーに残ります。ここには文字起こしを表示します。', texts: 'SMS', calls: '通話', vm: '留守番電話', talk: '通話の分数', perMonth: '月ごとの SMS と通話', kinds: '通話の種類', people: 'よくやり取りした相手', kind: '種類', who: '相手', number: '番号', when: '日時', secs: '長さ（秒）', transcript: '文字起こし',
    freeNote: '無料版では、すべての会話と通話を読み、会話を 1 つずつ、表を 100 行まで保存できます。完全版ではすべてをまとめて保存できます。', proTitle: 'Voicekeep 完全版', proBody: 'すべての会話をまとめて Web ページで、すべての SMS を CSV で、通話の記録と留守番電話の文字起こしを Excel 用に保存できます。' },
};
startApp({ key: 'voicekeep', name: 'Voicekeep', version: '1.0.0', storeId: '9NMDXD2TCPB8', live: false, T,
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null;
    const cols = [{ k: 'when', label: t('when'), time: true }, { k: 'kind', label: t('kind') }, { k: 'who', label: t('who') }, { k: 'number', label: t('number') }, { k: 'seconds', label: t('secs'), num: true }, { k: 'transcript', label: t('transcript'), wrap: true }];
    const rows = d.calls.map((c) => ({ ...c, when: c.time }));
    return { title: `${d.texts} ${t('texts')} · ${d.calls.length} ${t('calls')}`, sections: [
      { kind: 'overview', title: t('overview'), tiles: [[t('texts'), d.texts], [t('calls'), d.calls.length], [t('vm'), d.voicemails.length], [t('talk'), d.talkMin]], charts: [{ title: t('perMonth'), data: d.perMonth.map(([k, v]) => [k.slice(2), v]) }], lists: [{ title: t('kinds'), rows: d.kinds }, { title: t('people'), rows: d.people }] },
      d.chats.length && { kind: 'threads', title: t('texts'), threads: d.chats.map((c) => ({ ...c, sub: `${c.messages.length}` })) },
      d.calls.length && { kind: 'table', title: t('calls'), cols, rows },
    ].filter(Boolean) };
  } });
