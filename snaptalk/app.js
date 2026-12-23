import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
const T = {
  en: { drop: 'Drop your Snapchat data download (.zip) or chat_history.json here', sub: 'Read your saved Snapchat chats as conversations, search them and save them as web pages or text.', hint: 'Snapchat: Settings › My Data › choose “Chats” and turn on “Export JSON Files” › Submit. Snapchat emails a link when it is ready.', tag: 'Only chats that were saved in Snapchat are in the download. Snaps and media are listed by kind.', chats: 'Chats', messages: 'Messages', friends: 'Friends', perMonth: 'Messages by month', top: 'Most messages', kinds: 'Kinds of messages',
    freeNote: 'Free version: read and search every chat, save one chat at a time. The full version saves every chat at once and every message as a table for Excel.',
    proTitle: 'Snaptalk full version', proBody: 'Save every chat at once as web pages, and every message as a table for Excel.' },
  ja: { drop: 'Snapchat のデータのダウンロード（.zip）か chat_history.json をここにドラッグ', sub: '保存した Snapchat のチャットを会話の形で読んで検索し、Web ページやテキストで保存できます。', hint: 'Snapchat：設定 › マイデータ ›「チャット」を選んで「JSON ファイルをエクスポート」をオン › 送信。準備ができるとメールでリンクが届きます。', tag: 'ダウンロードに入るのは Snapchat の中で保存したチャットだけです。スナップやメディアは種類だけを表示します。', chats: 'チャット', messages: 'メッセージ', friends: '友だち', perMonth: '月ごとのメッセージ', top: 'メッセージの多い相手', kinds: 'メッセージの種類',
    freeNote: '無料版では、すべてのチャットを読んで検索し、1 つずつ保存できます。完全版では、すべてのチャットをまとめて保存し、すべてのメッセージを Excel 用の表で保存できます。',
    proTitle: 'Snaptalk 完全版', proBody: 'すべてのチャットをまとめて Web ページで、すべてのメッセージを Excel 用の表で保存できます。' },
};
startApp({ key: 'snaptalk', name: 'Snaptalk', version: '1.0.0', T,
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null;
    return { title: `${d.chats.length} ${t('chats').toLowerCase()}`, sections: [
      { kind: 'threads', title: t('chats'), threads: d.chats.map((c) => ({ ...c, sub: `${c.messages.length} ${t('messages').toLowerCase()}` })) },
      { kind: 'overview', title: t('overview'), tiles: [[t('chats'), d.chats.length], [t('messages'), d.total]], charts: [{ title: t('perMonth'), data: d.perMonth.map(([k, v]) => [k.slice(2), v]) }], lists: [{ title: t('top'), rows: d.top }, { title: t('kinds'), rows: d.kinds }] },
    ] };
  } });
