// Small shared helpers for the 12/23 Store apps: language, text, elements, saving, the Full version dialog, files in.
// Languages: the interface has seven (en, ja, de, fr, es, pt, ko) for the common parts; each app's own words are English and
// Japanese, and the other languages fall back to English word by word, so no language can stop the app.
export const LANGS = ['en', 'ja', 'de', 'fr', 'es', 'pt', 'ko'];
export const LANG = ((l) => (LANGS.includes(l) ? l : 'en'))(((typeof navigator !== 'undefined' && ((navigator.languages && navigator.languages[0]) || navigator.language)) || 'en').toLowerCase().slice(0, 2));

export function makeT(T) {
  const t = (k, v) => { let s = (T[LANG] && T[LANG][k]) ?? T.en[k] ?? k; if (v) for (const [a, b] of Object.entries(v)) s = s.replaceAll(`{${a}}`, b); return s; };
  document.documentElement.lang = LANG;
  for (const e of document.querySelectorAll('[data-i18n]')) e.textContent = t(e.dataset.i18n);
  return t;
}
export const $ = (id) => document.getElementById(id);
export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v; else if (k === 'html') e.innerHTML = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined && k !== false) e.append(k);
  return e;
}
export const safeName = (s) => String(s || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').replace(/\s+/g, ' ').trim().slice(0, 110) || 'untitled';
/** Save a blob to Downloads (the browser asks where when the user set it so). */
export function download(name, blob) {
  const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 120000); return name;
}

const PRO_TEXT = {
  en: { proBuy: 'Get the full version', proBuyP: 'Get the full version for {p}', proRestore: 'I already bought the full version', proWeb: 'The full version of {app} is sold in the Microsoft Store app. Install {app} from the Store, then get the full version there.', proOpenStore: 'Open in Microsoft Store', proLater: 'Not now', proFail: 'The purchase did not go through. Nothing was charged.', proNone: 'No full version purchase was found for this Microsoft account.', proOnce: 'One payment, no subscription. It stays with your Microsoft account.', fullBadge: 'Full version' },
  ja: { proBuy: '完全版にする', proBuyP: '{p} で完全版にする', proRestore: '購入済みの方はこちら', proWeb: '{app} の完全版は Microsoft Store 版で販売しています。Store から {app} を入れて、その中で完全版にしてください。', proOpenStore: 'Microsoft Store で開く', proLater: 'あとで', proFail: '購入は完了しませんでした。料金はかかっていません。', proNone: 'この Microsoft アカウントでは完全版の購入が見つかりませんでした。', proOnce: '一度の支払いだけで、月額ではありません。Microsoft アカウントにひもづきます。', fullBadge: '完全版' },
  de: { proBuy: 'Vollversion holen', proBuyP: 'Vollversion für {p} holen', proRestore: 'Ich habe die Vollversion schon gekauft', proWeb: 'Die Vollversion von {app} gibt es in der Microsoft-Store-App. Installieren Sie {app} aus dem Store und holen Sie dort die Vollversion.', proOpenStore: 'Im Microsoft Store öffnen', proLater: 'Nicht jetzt', proFail: 'Der Kauf wurde nicht abgeschlossen. Es wurde nichts berechnet.', proNone: 'Für dieses Microsoft-Konto wurde kein Kauf der Vollversion gefunden.', proOnce: 'Einmal zahlen, kein Abo. Der Kauf bleibt bei Ihrem Microsoft-Konto.', fullBadge: 'Vollversion' },
  fr: { proBuy: 'Obtenir la version complète', proBuyP: 'Obtenir la version complète pour {p}', proRestore: 'J’ai déjà acheté la version complète', proWeb: 'La version complète de {app} est vendue dans l’application Microsoft Store. Installez {app} depuis le Store, puis obtenez-y la version complète.', proOpenStore: 'Ouvrir dans le Microsoft Store', proLater: 'Plus tard', proFail: 'L’achat n’a pas abouti. Rien n’a été facturé.', proNone: 'Aucun achat de la version complète trouvé pour ce compte Microsoft.', proOnce: 'Un seul paiement, sans abonnement. Il reste lié à votre compte Microsoft.', fullBadge: 'Version complète' },
  es: { proBuy: 'Obtener la versión completa', proBuyP: 'Obtener la versión completa por {p}', proRestore: 'Ya compré la versión completa', proWeb: 'La versión completa de {app} se vende en la app de Microsoft Store. Instala {app} desde la Store y consigue allí la versión completa.', proOpenStore: 'Abrir en Microsoft Store', proLater: 'Ahora no', proFail: 'La compra no se completó. No se cobró nada.', proNone: 'No se encontró ninguna compra de la versión completa para esta cuenta Microsoft.', proOnce: 'Un solo pago, sin suscripción. Queda en tu cuenta Microsoft.', fullBadge: 'Versión completa' },
  pt: { proBuy: 'Obter a versão completa', proBuyP: 'Obter a versão completa por {p}', proRestore: 'Já comprei a versão completa', proWeb: 'A versão completa do {app} é vendida no app Microsoft Store. Instale o {app} pela Store e obtenha a versão completa lá.', proOpenStore: 'Abrir na Microsoft Store', proLater: 'Agora não', proFail: 'A compra não foi concluída. Nada foi cobrado.', proNone: 'Nenhuma compra da versão completa foi encontrada para esta conta Microsoft.', proOnce: 'Um único pagamento, sem assinatura. Fica na sua conta Microsoft.', fullBadge: 'Versão completa' },
  ko: { proBuy: '정식 버전 받기', proBuyP: '{p}에 정식 버전 받기', proRestore: '이미 정식 버전을 구입했습니다', proWeb: '{app} 정식 버전은 Microsoft Store 앱에서 판매합니다. Store에서 {app}을(를) 설치한 뒤 그 안에서 정식 버전을 받으세요.', proOpenStore: 'Microsoft Store에서 열기', proLater: '나중에', proFail: '구입이 완료되지 않았습니다. 요금은 청구되지 않았습니다.', proNone: '이 Microsoft 계정에서 정식 버전 구입 내역을 찾지 못했습니다.', proOnce: '한 번만 결제하며 구독이 아닙니다. Microsoft 계정에 연결됩니다.', fullBadge: '정식 버전' },
};
export const FULL_BADGE = PRO_TEXT[LANG].fullBadge;
export function withPro(T, app) { for (const l of LANGS) { T[l] = T[l] || {}; for (const [k, v] of Object.entries(PRO_TEXT[l])) T[l][k] ??= v.replaceAll('{app}', app); } return T; }

/** The Full version dialog. `pro` is from makePro, `t` the text function, `onDone` runs after a purchase. */
export function showPro(pro, t, onDone) {
  const msg = el('p', { class: 'pro-msg' });
  const close = () => back.remove(); const done = () => { close(); if (onDone) onDone(); };
  let actions;
  if (pro.where() === 'store') {
    const b = el('button', { class: 'btn primary big', onclick: async () => { b.disabled = true; try { (await pro.buy()) ? done() : (msg.textContent = t('proFail')); } catch (e) { msg.textContent = t('proFail'); } b.disabled = false; } }, pro.price() ? t('proBuyP', { p: pro.price() }) : t('proBuy'));
    actions = [el('div', { class: 'row' }, b), el('p', {}, el('button', { class: 'link', onclick: async () => ((await pro.restore()) ? done() : (msg.textContent = t('proNone'))) }, t('proRestore')))];
  } else actions = [el('p', {}, t('proWeb')), el('div', { class: 'row' }, el('a', { class: 'btn primary big', href: pro.storeApp }, t('proOpenStore')))];
  const back = el('div', { class: 'modal-back', onclick: (e) => { if (e.target === back) close(); } },
    el('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' }, el('h2', {}, t('proTitle')), el('p', {}, t('proBody')), el('p', { class: 'small' }, t('proOnce')), ...actions, msg, el('button', { class: 'btn ghost', onclick: close }, t('proLater'))));
  document.body.append(back);
}

export async function filesFromDrop(dt) {
  const out = [];
  const items = [...(dt.items || [])].map((i) => i.webkitGetAsEntry && i.webkitGetAsEntry()).filter(Boolean);
  if (!items.length) { for (const f of dt.files) out.push({ file: f, path: f.name }); return out; }
  const walk = async (entry, prefix) => {
    if (entry.isFile) { const f = await new Promise((r, j) => entry.file(r, j)); out.push({ file: f, path: prefix + f.name }); return; }
    const reader = entry.createReader();
    for (;;) { const batch = await new Promise((r, j) => reader.readEntries(r, j)); if (!batch.length) break; for (const e of batch) await walk(e, prefix + entry.name + '/'); }
  };
  for (const e of items) await walk(e, '');
  return out;
}
export const filesFromInput = (list) => [...list].map((f) => ({ file: f, path: f.webkitRelativePath || f.name }));
