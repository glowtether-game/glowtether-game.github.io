import { Unzip, UnzipInflate } from './vendor/fflate.js';
import { startChatApp, SHELL_TEXT } from './vendor/chatapp.js';
import { readSlack } from './src/slack.js';

const VERSION = '1.0.0';
const T = {
  en: { ...SHELL_TEXT.en,
    drop: 'Drop your Slack export (.zip or the unzipped folder) here', sub: 'Every channel and thread of your workspace, readable and searchable. Everything stays on this PC.',
    chooseFile: 'Choose the export zip', chooseFolder: 'Choose the unzipped folder',
    hint: 'In Slack (workspace owner or admin): Workspace settings › Import/Export data › Export › Start export. Slack emails a link to the zip.',
    tag: 'Shows names instead of user IDs, links, threads and reactions. Files are listed by name (their links need a Slack sign-in, so they are not downloaded).',
    none: 'No messages were found. Choose the zip that Slack made with “Export”, or the folder after unzipping it.', nChats: '{n} channels',
    cvFindChat: 'Find a channel…', cvMissing: 'file link needs Slack – not in the export',
    proTitle: 'Slackkeep full version', proBody: 'Save channels as web pages, as text or as tables for Excel (one or every channel at once), and print or save them as PDF.',
  },
  ja: { ...SHELL_TEXT.ja,
    drop: 'Slack の書き出し（.zip か展開したフォルダー）をここにドラッグ', sub: 'ワークスペースのすべてのチャンネルとスレッドを読む・探す。すべてこの PC の中で動きます。',
    chooseFile: '書き出しの zip を選ぶ', chooseFolder: '展開したフォルダーを選ぶ',
    hint: 'Slack で（ワークスペースのオーナーか管理者）：ワークスペースの設定 › データのインポート/エクスポート › エクスポート › エクスポートを開始。zip のリンクがメールで届きます。',
    tag: 'ユーザー ID ではなく名前で、リンク・スレッド・リアクションも表示します。ファイルは名前だけ表示します（リンクは Slack へのログインが要るため、ダウンロードしません）。',
    none: 'メッセージが見つかりませんでした。Slack の「エクスポート」で作った zip か、展開したフォルダーを選んでください。', nChats: '{n} チャンネル',
    cvFindChat: 'チャンネルを探す…', cvMissing: 'ファイルのリンクは Slack が必要なため、書き出しに含まれていません',
    proTitle: 'Slackkeep 完全版', proBody: 'チャンネルを Web ページ・テキスト・Excel 用の表で保存（1 つでも全部まとめてでも）、印刷や PDF での保存ができます。',
  },
};

async function parse(list, busy, t) {
  const files = new Map(); let n = 0;
  const take = async (path, text) => { try { files.set(path, JSON.parse(text)); } catch (e) {} if (++n % 200 === 0) busy(t('reading') + ' ' + n); };
  for (const { file, path } of list) {
    if (/\.zip$/i.test(path)) {
      const uz = new Unzip(); uz.register(UnzipInflate); const done = [];
      uz.onfile = (f) => { if (!/\.json$/i.test(f.name)) return; const parts = []; f.ondata = (e, d, fin) => { if (e) throw e; parts.push(d); if (fin) done.push([f.name, new Blob(parts)]); }; f.start(); };
      const r = file.stream().getReader();
      for (;;) { const { value, done: end } = await r.read(); uz.push(value || new Uint8Array(0), !!end); while (done.length) { const [nm, b] = done.shift(); await take(nm, await b.text()); } if (end) break; }
    } else if (/\.json$/i.test(path)) await take(path, await file.text());
  }
  return readSlack(files).map((c) => ({ id: c.id, name: c.name + (c.archived ? ' (archived)' : ''), me: '',
    messages: c.messages.map((m) => ({ ts: m.ts, from: m.from, text: m.text, sys: m.sys, media: m.files.map((nm) => ({ name: nm, kind: 'file', blob: async () => { throw new Error('not in export'); } })) })) }));
}

startChatApp({ key: 'slackkeep', name: 'Slackkeep', storeId: '', sku: 'slackkeep_full', version: VERSION, live: false, T, parse });
