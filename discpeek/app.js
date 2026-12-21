import { Unzip, UnzipInflate } from './vendor/fflate.js';
import { startChatApp, SHELL_TEXT } from './vendor/chatapp.js';
import { LANG, saveTo, csvBlob, safeName } from './vendor/appkit.js';
import { statsView, STATS_TEXT } from './vendor/statsview.js';
import { parseDiscord, attachmentRows } from './src/discord.js';

const VERSION = '1.0.0';
const T = {
  en: { ...SHELL_TEXT.en, ...STATS_TEXT.en,
    drop: 'Drop your Discord data package (package.zip) or its folder here', sub: 'Every message you sent, by server, channel and direct message. Everything stays on this PC.',
    chooseFile: 'Choose package.zip', chooseFolder: 'Choose the unpacked folder', hint: 'In Discord: User Settings › Data & Privacy › Request all of my data. Discord emails you a link to package.zip (it can take some days).',
    tag: 'The package holds only the messages you wrote, not other people’s. Attached files are listed as links; they are not inside the package.',
    none: 'No messages were found. Choose package.zip from Discord, or the folder with the “Messages” folder inside.',
    attList: 'List of attachments (.csv)', attListSub: 'Date, channel and link of every file you sent', savedFile: 'Saved {f}.',
    proTitle: 'Discpeek full version', proBody: 'Save channels as a web page, as text or as a table for Excel, save every channel at once, see word and time statistics, and save the list of every attachment.',
  },
  ja: { ...SHELL_TEXT.ja, ...STATS_TEXT.ja,
    drop: 'Discord のデータパッケージ（package.zip）かそのフォルダーをここにドラッグ', sub: '送ったメッセージを、サーバー・チャンネル・DM ごとに。すべてこの PC の中で動きます。',
    chooseFile: 'package.zip を選ぶ', chooseFolder: '展開したフォルダーを選ぶ', hint: 'Discord で：ユーザー設定 › データとプライバシー › すべてのデータをリクエスト。package.zip のリンクがメールで届きます（数日かかることがあります）。',
    tag: 'パッケージに入っているのは自分が書いたメッセージだけで、ほかの人のメッセージは入っていません。添付ファイルはリンクとして表示します（ファイル自体はパッケージに入っていません）。',
    none: 'メッセージが見つかりませんでした。Discord から届いた package.zip か、「Messages」フォルダーが入ったフォルダーを選んでください。',
    attList: '添付ファイルの一覧（.csv）', attListSub: '送ったファイルの日付・チャンネル・リンク', savedFile: '{f} を保存しました。',
    proTitle: 'Discpeek 完全版', proBody: 'チャンネルを Web ページ・テキスト・Excel 用の表で保存、すべてのチャンネルをまとめて保存、言葉と時間の統計、添付ファイルの一覧の保存ができます。',
  },
};

const WANT = (n) => /(^|\/)(messages\/(index\.json|c?\d+\/(channel\.json|messages\.(json|csv))))$/i.test(n) || /(^|\/)account\/user\.json$/i.test(n);

async function parse(list, busy, t) {
  const files = new Map(); let n = 0;
  for (const { file, path } of list) {
    if (/\.zip$/i.test(path)) {
      const uz = new Unzip(); uz.register(UnzipInflate); const done = [];
      uz.onfile = (f) => { if (!WANT(f.name)) return; const parts = []; f.ondata = (e, d, fin) => { if (e) throw e; parts.push(d); if (fin) done.push([f.name, new Blob(parts)]); }; f.start(); };
      const r = file.stream().getReader();
      for (;;) { const { value, done: end } = await r.read(); uz.push(value || new Uint8Array(0), !!end); while (done.length) { const [nm, b] = done.shift(); files.set(nm, await b.text()); if (++n % 50 === 0) busy(t('reading') + ' ' + n); } if (end) break; }
    } else if (WANT(path)) files.set(path, await file.text());
  }
  const { me, convs } = parseDiscord(files);
  return convs.map((c) => ({ id: c.id, name: c.name, me, messages: c.messages.map((m) => ({ ts: m.ts, from: m.from, sys: false, attachments: m.attachments,
    text: [m.text, ...m.attachments].filter(Boolean).join('\n'), media: [] })) }));
}

const tt = (k, v) => { let s = (T[LANG] || T.en)[k] ?? T.en[k] ?? k; if (v) for (const [a, b] of Object.entries(v)) s = s.replaceAll(`{${a}}`, b); return s; };
const app = startChatApp({ key: 'discpeek', name: 'Discpeek', storeId: '', sku: 'discpeek_full', version: VERSION, live: false, T, parse,
  viewOpts: { statsPro: true, moreStats: statsView(tt, LANG),
    extraExports: [{ label: 'attList', sub: 'attListSub', fn: async (conv, convs) => { const n = await saveTo(null, safeName('Discpeek attachments') + '.csv', csvBlob(attachmentRows(convs)), new Set()); app.toast(tt('savedFile', { f: n })); } }] } });
export { parse };
