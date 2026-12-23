import { startApp } from './vendor/engine.js';
import { parse, postMd } from './src/parse.js';
const T = {
  en: { drop: 'Drop your Reddit data export (.zip) here', sub: 'Read your Reddit posts, comments, private messages and chats, see where you spend your time, and keep a copy you can search.', hint: 'reddit.com/settings/data-request › Request data. Reddit sends a message with the download link when it is ready.', tag: 'IP addresses in the export are never shown or saved.', posts: 'Posts', comments: 'Comments', msgs: 'Messages', saved: 'Saved', subs: 'Communities', votes: 'Votes', up: 'Upvotes', down: 'Downvotes', perMonth: 'Posts and comments by month', topSubs: 'Where you post most', when: 'When', community: 'Community', text: 'Text', link: 'Link', kind: 'Kind', joined: 'Joined communities',
    freeNote: 'Free version: read and search everything, save one post or chat at a time and up to 100 rows of a table. The full version saves everything at once.', proTitle: 'Redditkeep full version', proBody: 'Save every post at once as Markdown or web pages, every comment and saved link for Excel, and every message and chat.' },
  ja: { drop: 'Reddit のデータの書き出し（.zip）をここにドラッグ', sub: 'Reddit の投稿・コメント・メッセージ・チャットを読み、どこで時間を使ったかを見て、検索できる控えを残します。', hint: 'reddit.com/settings/data-request › データをリクエスト。準備ができると、ダウンロードのリンクがメッセージで届きます。', tag: '書き出しに入っている IP アドレスは、表示も保存もしません。', posts: '投稿', comments: 'コメント', msgs: 'メッセージ', saved: '保存済み', subs: 'コミュニティ', votes: '投票', up: '高評価', down: '低評価', perMonth: '月ごとの投稿とコメント', topSubs: 'よく書き込むコミュニティ', when: '日時', community: 'コミュニティ', text: '本文', link: 'リンク', kind: '種類', joined: '参加しているコミュニティ',
    freeNote: '無料版では、すべてを読んで検索し、投稿やチャットを 1 つずつ、表を 100 行まで保存できます。完全版ではすべてをまとめて保存できます。', proTitle: 'Redditkeep 完全版', proBody: 'すべての投稿をまとめて Markdown や Web ページで、すべてのコメントと保存したリンクを Excel 用に、すべてのメッセージとチャットも保存できます。' },
};
startApp({ key: 'redditkeep', name: 'Redditkeep', version: '1.0.0', storeId: '9NKCMKZ2VKJC', live: false, T,
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null;
    return { title: `${d.posts.length} ${t('posts').toLowerCase()} · ${d.comments.length} ${t('comments').toLowerCase()}`, sections: [
      { kind: 'overview', title: t('overview'), tiles: [[t('posts'), d.posts.length], [t('comments'), d.comments.length], [t('msgs'), d.chats.reduce((a, c) => a + c.messages.length, 0)], [t('saved'), d.saved.length], [t('up'), d.up], [t('down'), d.down]], charts: [{ title: t('perMonth'), data: d.perMonth.map(([k, v]) => [k.slice(2), v]) }], lists: [{ title: t('topSubs'), rows: d.topSubs.map(([k, v]) => ['r/' + k, v]) }, d.subs.length && { title: t('joined'), rows: d.subs.slice(0, 30).map((s) => ['r/' + s, '']) }].filter(Boolean) },
      d.posts.length && { kind: 'items', title: t('posts'), items: d.posts.map((p) => ({ title: p.title || '(untitled)', sub: `r/${p.sub}`, meta: [[t('community'), 'r/' + p.sub], [t('when'), p.date ? p.date.toISOString().slice(0, 16).replace('T', ' ') : '']], md: postMd(p), file: p.title, p })), listCols: [[t('when'), (it) => (it.p.date ? it.p.date.toISOString().slice(0, 16).replace('T', ' ') : '')], [t('community'), (it) => it.p.sub], [t('text'), (it) => it.p.title], [t('link'), (it) => it.p.link]] },
      d.comments.length && { kind: 'table', title: t('comments'), cols: [{ k: 'date', label: t('when') }, { k: 'sub', label: t('community') }, { k: 'body', label: t('text'), wrap: true }, { k: 'link', label: t('link') }], rows: d.comments },
      d.chats.length && { kind: 'threads', title: t('msgs'), threads: d.chats },
      d.saved.length && { kind: 'table', title: t('saved'), cols: [{ k: 'kind', label: t('kind') }, { k: 'sub', label: t('community') }, { k: 'link', label: t('link') }], rows: d.saved },
    ].filter(Boolean) };
  } });
