import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
const T = {
  en: { drop: 'Drop your Bluesky repository file (repo.car) here', sub: 'Open the repo.car file from Bluesky’s “Export my data” and read every post, reply, like, repost and follow. Save them as Markdown, web pages or a table.', hint: 'Bluesky: Settings › Account › Export my data › Download CAR file.', tag: 'Pictures are not inside repo.car; each picture is listed with its description and id.', posts: 'Posts', replies: 'Replies', likes: 'Likes', reposts: 'Reposts', follows: 'Follows', blocks: 'Blocks', images: 'With pictures', perMonth: 'Posts by month', tags: 'Hashtags', langs: 'Languages', when: 'When', text: 'Text', link: 'Link', account: 'Account (DID)', liked: 'Liked post', kind: 'Kind', alt: 'Picture description',
    freeNote: 'Free version: read and search everything, save one post at a time and up to 100 rows of a table. The full version saves everything at once.', proTitle: 'Skykeep full version', proBody: 'Save every Bluesky post at once as Markdown or web pages, and every post, like, repost and follow as a table for Excel.' },
  ja: { drop: 'Bluesky のリポジトリのファイル（repo.car）をここにドラッグ', sub: 'Bluesky の「データをエクスポート」で得た repo.car を開き、すべての投稿・返信・いいね・リポスト・フォローを読めます。Markdown・Web ページ・表で保存できます。', hint: 'Bluesky：設定 › アカウント › データをエクスポート › CAR ファイルをダウンロード。', tag: '画像は repo.car に入っていないため、画像ごとに説明文と ID を表示します。', posts: '投稿', replies: '返信', likes: 'いいね', reposts: 'リポスト', follows: 'フォロー', blocks: 'ブロック', images: '画像つき', perMonth: '月ごとの投稿', tags: 'ハッシュタグ', langs: '言語', when: '日時', text: '本文', link: 'リンク', account: 'アカウント（DID）', liked: 'いいねした投稿', kind: '種類', alt: '画像の説明',
    freeNote: '無料版では、すべてを読んで検索し、投稿を 1 つずつ、表を 100 行まで保存できます。完全版ではすべてをまとめて保存できます。', proTitle: 'Skykeep 完全版', proBody: 'Bluesky のすべての投稿をまとめて Markdown や Web ページで、すべての投稿・いいね・リポスト・フォローを Excel 用の表で保存できます。' },
};
startApp({ key: 'skykeep', name: 'Skykeep', version: '1.0.0', storeId: '9NW6LXZZGPQG', live: false, T,
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null;
    const stamp = (x) => (x ? x.toISOString().slice(0, 16).replace('T', ' ') : '');
    const md = (p) => p.text + (p.images.length ? '\n\n' + p.images.map((i) => `- 🖼 ${i.alt || '(no description)'} — ${i.ref}`).join('\n') : '') + (p.link ? `\n\n<${p.link}>` : '') + (p.quote ? `\n\n> ${p.quote}` : '');
    return { title: d.profile?.name || `${d.posts.length} ${t('posts').toLowerCase()}`, sections: [
      { kind: 'items', title: t('posts'), items: d.posts.map((p) => ({ title: p.text.split('\n')[0].slice(0, 80) || '🖼', sub: stamp(p.time) + (p.reply ? ' · ↩' : ''), meta: [[t('when'), stamp(p.time)]].concat(p.replyTo ? [['↩', p.replyTo]] : []), md: md(p), file: stamp(p.time).replace(/[: ]/g, '-'), p })), listCols: [[t('when'), (it) => stamp(it.p.time)], [t('text'), (it) => it.p.text]] },
      { kind: 'overview', title: t('overview'), tiles: [[t('posts'), d.posts.length - d.replies], [t('replies'), d.replies], [t('images'), d.withImages], [t('likes'), d.likes.length], [t('reposts'), d.reposts.length], [t('follows'), d.follows.length]], charts: [{ title: t('perMonth'), data: d.perMonth.map(([k, v]) => [k.slice(2), v]) }], lists: [{ title: t('tags'), rows: d.tags }, { title: t('langs'), rows: d.langs }] },
      { kind: 'table', title: t('likes') + ' · ' + t('reposts'), cols: [{ k: 'time', label: t('when') }, { k: 'kind', label: t('kind') }, { k: 'uri', label: t('liked') }], rows: [...d.likes.map((x) => ({ ...x, kind: t('likes') })), ...d.reposts.map((x) => ({ ...x, kind: t('reposts') }))].sort((a, b) => (b.time || 0) - (a.time || 0)) },
      { kind: 'table', title: t('follows'), cols: [{ k: 'time', label: t('when') }, { k: 'kind', label: t('kind') }, { k: 'did', label: t('account') }], rows: [...d.follows.map((x) => ({ ...x, kind: t('follows') })), ...d.blocks.map((x) => ({ ...x, kind: t('blocks') }))] },
    ] };
  } });
