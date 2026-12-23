import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
const T = {
  en: { drop: 'Drop your Google Takeout “Google Chat” or “Hangouts” here (zip or folder)', sub: 'Read your Google Chat and old Hangouts conversations with their pictures, search them and save them.', hint: 'takeout.google.com › choose “Google Chat” (and “Hangouts” if you still have it) › Export. Choose the folder after unzipping, or the zip itself.', tag: 'Your own messages are shown on the right when the Takeout has your user file.', chats: 'Conversations', messages: 'Messages', files: 'Attachments', perMonth: 'Messages by month', people: 'Who wrote most',
    freeNote: 'Free version: read and search every conversation, save one at a time. The full version saves every conversation at once and every message as a table for Excel.',
    proTitle: 'Hangkeep full version', proBody: 'Save every Google Chat and Hangouts conversation at once as web pages, and every message as a table for Excel.' },
  ja: { drop: 'Google Takeout の「Google Chat」か「ハングアウト」をここにドラッグ（zip かフォルダー）', sub: 'Google Chat と昔のハングアウトの会話を写真つきで読み、検索して保存できます。', hint: 'takeout.google.com ›「Google Chat」（残っていれば「ハングアウト」も）を選ぶ › エクスポート。zip のままでも、展開したフォルダーでも開けます。', tag: 'Takeout に自分のユーザーのファイルがあれば、自分のメッセージは右に表示されます。', chats: '会話', messages: 'メッセージ', files: '添付', perMonth: '月ごとのメッセージ', people: 'よく書いた人',
    freeNote: '無料版では、すべての会話を読んで検索し、1 つずつ保存できます。完全版では、すべての会話をまとめて保存し、すべてのメッセージを Excel 用の表で保存できます。',
    proTitle: 'Hangkeep 完全版', proBody: 'Google Chat とハングアウトのすべての会話をまとめて Web ページで、すべてのメッセージを Excel 用の表で保存できます。' },
};
startApp({ key: 'hangkeep', name: 'Hangkeep', version: '1.0.0', storeId: '9MXDC858JKNM', live: false, T,
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null;
    return { title: `${d.chats.length} ${t('chats').toLowerCase()}`, sections: [
      { kind: 'threads', title: t('chats'), threads: d.chats.map((c) => ({ ...c, sub: c.sub || `${c.messages.length} ${t('messages').toLowerCase()}` })) },
      { kind: 'overview', title: t('overview'), tiles: [[t('chats'), d.chats.length], [t('messages'), d.total], [t('files'), d.files]], charts: [{ title: t('perMonth'), data: d.perMonth.map(([k, v]) => [k.slice(2), v]) }], lists: [{ title: t('people'), rows: d.people }] },
    ] };
  } });
