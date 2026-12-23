import { startApp } from './vendor/engine.js';
import { parse, contactsCsv } from './src/parse.js';
import { toCsv } from './vendor/util.js';
const T = {
  en: { drop: 'Drop your LinkedIn data export (.zip) here', sub: 'See your LinkedIn connections, messages, posts and work history from the data export, and save your contacts for Outlook or Google Contacts.', hint: 'LinkedIn: Me › Settings & Privacy › Data privacy › Get a copy of your data. Choose the larger archive or the parts you want, then download the zip.', tag: 'Email addresses only appear for connections who allowed it.', conns: 'Connections', msgs: 'Messages', posts: 'Posts', jobs: 'Work history', perYear: 'New connections per year', companies: 'Top companies in your network', titles: 'Top job titles', withEmail: 'With email', name: 'Name', company: 'Company', position: 'Position', email: 'Email', on: 'Connected on', from: 'From', to: 'To', where: 'Where', text: 'Text', link: 'Link', outlook: 'Contacts for Outlook and Google (.csv)', outlookSub: 'Name, company, job title and email',
    freeNote: 'Free version: everything to read and search, save one conversation at a time and up to 100 rows of a table. The full version saves everything, including the contacts file.', proTitle: 'Workkeep full version', proBody: 'Save every connection as a contacts file for Outlook and Google Contacts, every conversation, post and table at once.' },
  ja: { drop: 'LinkedIn のデータの書き出し（.zip）をここにドラッグ', sub: 'LinkedIn のつながり・メッセージ・投稿・職歴をデータの書き出しから見て、連絡先を Outlook や Google コンタクト用に保存できます。', hint: 'LinkedIn：ミー › 設定とプライバシー › データプライバシー › データのコピーを取得。大きいアーカイブか必要な項目を選び、zip をダウンロードします。', tag: 'メールアドレスは、公開を許可したつながりの分だけ入っています。', conns: 'つながり', msgs: 'メッセージ', posts: '投稿', jobs: '職歴', perYear: '年ごとの新しいつながり', companies: 'つながりの多い会社', titles: '多い役職', withEmail: 'メールあり', name: '名前', company: '会社', position: '役職', email: 'メール', on: 'つながった日', from: '開始', to: '終了', where: '場所', text: '本文', link: 'リンク', outlook: 'Outlook・Google 用の連絡先（.csv）', outlookSub: '名前・会社・役職・メール',
    freeNote: '無料版では、すべてを読んで検索し、会話を 1 つずつ、表を 100 行まで保存できます。完全版では、連絡先のファイルを含めてすべて保存できます。', proTitle: 'Workkeep 完全版', proBody: 'すべてのつながりを Outlook・Google コンタクト用の連絡先ファイルで、すべての会話・投稿・表をまとめて保存できます。' },
};
startApp({ key: 'workkeep', name: 'Workkeep', version: '1.0.0', storeId: '9P2R0WRQXFDH', live: false, T,
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null;
    const outlook = [t('outlook'), t('outlookSub'), (c) => c.save('LinkedIn contacts.csv', toCsv(contactsCsv(d.connections))), true];
    return { title: d.me || `${d.connections.length} ${t('conns').toLowerCase()}`, sections: [
      { kind: 'overview', title: t('overview'), tiles: [[t('conns'), d.connections.length], [t('withEmail'), d.withEmail], [t('msgs'), d.chats.reduce((a, c) => a + c.messages.length, 0)], [t('posts'), d.shares.length]], charts: [{ title: t('perYear'), data: d.perYear }], lists: [{ title: t('companies'), rows: d.companies }, { title: t('titles'), rows: d.titles }], actions: [outlook] },
      { kind: 'table', title: t('conns'), cols: [{ k: 'name', label: t('name') }, { k: 'company', label: t('company') }, { k: 'position', label: t('position') }, { k: 'email', label: t('email') }, { k: 'on', label: t('on'), time: false }, { k: 'url', label: t('link') }], rows: d.connections, actions: [outlook] },
      d.chats.length && { kind: 'threads', title: t('msgs'), threads: d.chats },
      d.shares.length && { kind: 'table', title: t('posts'), cols: [{ k: 'date', label: t('on'), time: false }, { k: 'text', label: t('text'), wrap: true }, { k: 'link', label: t('link') }], rows: d.shares },
      d.positions.length && { kind: 'table', title: t('jobs'), cols: [{ k: 'company', label: t('company') }, { k: 'title', label: t('position') }, { k: 'from', label: t('from') }, { k: 'to', label: t('to') }, { k: 'where', label: t('where') }, { k: 'text', label: t('text'), wrap: true }], rows: d.positions },
    ].filter(Boolean) };
  } });
