import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
const T = {
  en: { drop: 'Drop your GroupMe export (.zip) here', sub: 'Read every GroupMe group and direct message as a conversation, see who talks most and the most-liked messages, and save it all.', hint: 'GroupMe on the web: your profile › Export my data › choose chats › Create export. Download the zip when it is ready.', tag: 'Pictures stay on GroupMe; their web addresses are listed so you can keep them.', chats: 'Chats', messages: 'Messages', perMonth: 'Messages by month', people: 'Who wrote most', liked: 'Most liked', likes: 'Likes', chat: 'Chat', from: 'From', when: 'When', text: 'Message', photos: 'Picture links', url: 'Address',
    freeNote: 'Free version: read and search every chat, save one chat at a time and up to 100 rows of a table. The full version saves everything at once.', proTitle: 'Groupkeep full version', proBody: 'Save every GroupMe chat at once as web pages, every message as CSV or Excel, and the full list of picture links.' },
  ja: { drop: 'GroupMe の書き出し（.zip）をここにドラッグ', sub: 'GroupMe のすべてのグループと個人チャットを会話の形で読み、よく書いた人やいいねの多いメッセージを見て、まとめて保存できます。', hint: 'Web 版 GroupMe：プロフィール › Export my data › チャットを選ぶ › Create export。準備ができたら zip をダウンロードします。', tag: '写真は GroupMe に残ります。写真のアドレスを一覧にするので、控えておけます。', chats: 'チャット', messages: 'メッセージ', perMonth: '月ごとのメッセージ', people: 'よく書いた人', liked: 'いいねの多いメッセージ', likes: 'いいね', chat: 'チャット', from: '送った人', when: '日時', text: 'メッセージ', photos: '写真のアドレス', url: 'アドレス',
    freeNote: '無料版では、すべてのチャットを読んで検索し、チャットを 1 つずつ、表を 100 行まで保存できます。完全版ではすべてをまとめて保存できます。', proTitle: 'Groupkeep 完全版', proBody: 'GroupMe のすべてのチャットをまとめて Web ページで、すべてのメッセージを CSV・Excel で、写真のアドレスの一覧も保存できます。' },
};
startApp({ key: 'groupkeep', name: 'Groupkeep', version: '1.0.0', storeId: '9P84JDK57V8M', live: false, T,
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null;
    const mcols = [{ k: 'time', label: t('when') }, { k: 'chat', label: t('chat') }, { k: 'from', label: t('from') }, { k: 'likes', label: t('likes'), num: true }, { k: 'text', label: t('text'), wrap: true }];
    return { title: `${d.chats.length} ${t('chats').toLowerCase()}`, sections: [
      { kind: 'threads', title: t('chats'), threads: d.chats.map((c) => ({ ...c, sub: `${c.messages.length} ${t('messages').toLowerCase()}` })) },
      { kind: 'overview', title: t('overview'), tiles: [[t('chats'), d.chats.length], [t('messages'), d.all.length], [t('photos'), d.photos.length]], charts: [{ title: t('perMonth'), data: d.perMonth.map(([k, v]) => [k.slice(2), v]) }], lists: [{ title: t('people'), rows: d.people }] },
      { kind: 'table', title: t('liked'), cols: mcols, rows: d.liked },
      d.photos.length && { kind: 'table', title: t('photos'), cols: [{ k: 'time', label: t('when') }, { k: 'chat', label: t('chat') }, { k: 'from', label: t('from') }, { k: 'url', label: t('url'), wrap: true }], rows: d.photos },
    ].filter(Boolean) };
  } });
