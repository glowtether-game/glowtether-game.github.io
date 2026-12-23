import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
const T = {
  en: { drop: 'Drop KakaoTalk chat exports (.txt or .zip) here', sub: 'Read KakaoTalk chats you exported as a clean conversation with dates, search them, see who talks when, and save them as web pages, Word or CSV.', hint: 'KakaoTalk for PC: open the chat › ≡ › Save chat (대화 내보내기). On the phone: chat room › ≡ › ⚙ › Export chats › Save text only.', tag: 'Korean, English and Japanese exports from the PC and the phone apps are read.', chats: 'Chats', messages: 'Messages', perMonth: 'Messages by month', people: 'Who wrote most', hours: 'By hour of day', kinds: 'Photos, videos and files',
    freeNote: 'Free version: read and search every chat, save one chat at a time. The full version saves every chat at once and every message as a table for Excel.', proTitle: 'Talkpeek full version', proBody: 'Save every KakaoTalk chat at once as web pages and every message as a table for Excel.' },
  ja: { drop: 'カカオトークのトークの書き出し（.txt か .zip）をここにドラッグ', sub: '書き出したカカオトークのトークを、日付つきの読みやすい会話にして検索し、誰がいつ話したかを見て、Web ページ・Word・CSV で保存できます。', hint: 'PC 版カカオトーク：トークを開く › ≡ › トークを保存。スマホ：トークルーム › ≡ › ⚙ › トーク内容をエクスポート › テキストのみ保存。', tag: '韓国語・英語・日本語の、PC とスマホのどちらの書き出しも読めます。', chats: 'トーク', messages: 'メッセージ', perMonth: '月ごとのメッセージ', people: 'よく書いた人', hours: '時間帯ごと', kinds: '写真・動画・ファイル',
    freeNote: '無料版では、すべてのトークを読んで検索し、1 つずつ保存できます。完全版では、すべてのトークをまとめて保存し、すべてのメッセージを Excel 用の表で保存できます。', proTitle: 'Talkpeek 完全版', proBody: 'カカオトークのすべてのトークをまとめて Web ページで、すべてのメッセージを Excel 用の表で保存できます。' },
};
startApp({ key: 'talkpeek', name: 'Talkpeek', version: '1.0.0', storeId: '9PBWV0WTD41P', live: false, T,
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null;
    return { title: `${d.chats.length} ${t('chats').toLowerCase()} · ${d.total} ${t('messages').toLowerCase()}`, sections: [
      { kind: 'threads', title: t('chats'), threads: d.chats.map((c) => ({ ...c, sub: `${c.messages.length} ${t('messages').toLowerCase()}` })) },
      { kind: 'overview', title: t('overview'), tiles: [[t('chats'), d.chats.length], [t('messages'), d.total]], charts: [{ title: t('perMonth'), data: d.perMonth.map(([k, v]) => [k.slice(2), v]) }, { title: t('hours'), data: d.hours }], lists: [{ title: t('people'), rows: d.people }, { title: t('kinds'), rows: d.kinds }] },
    ] };
  } });
