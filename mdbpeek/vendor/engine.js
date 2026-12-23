// The common viewer of the 12/23 Store apps. An app gives parse(list) -> a model made of sections
// (overview, table, items, threads, files, map, custom); the engine shows them as tabs with search, sorting and saving,
// and keeps the free version to quantity limits (no watermark, no time limit).
import { zipSync, strToU8 } from './fflate.js';
import { makePro } from './pro.js';
import { makeNudge } from './nudge.js';
import { showMore } from './more.js';
import { xlsx } from './xlsx.js';
import { mdToHtml } from './mdlite.js';
import { LANG, LANGS, makeT, $, el, showPro, withPro, download, safeName, FULL_BADGE, filesFromDrop, filesFromInput } from './appkit.js';
import { toCsv, escHtml, htmlText, ymd, SHOWABLE, td } from './util.js';

const B = {
  en: { reading: 'Reading…', err: 'Something went wrong: {m}', privacy: 'Privacy', back: '← Open another', saved: 'Saved {f}.', save: 'Save', chooseFile: 'Choose files', chooseFolder: 'Choose a folder', showMore: 'Show more', none: 'Nothing was found in these files.', search: 'Search…', overview: 'Overview', shown: '{n} of {t} shown', csv: 'This table as CSV (.csv)', csvSub: 'For Excel or Google Sheets', xlsx: 'Excel workbook (.xlsx)', xlsxSub: 'Every table, each on its own sheet', zipCsv: 'Every table as CSV (.zip)', zipCsvSub: 'One CSV file per table', freeRows: 'Free version: saved the first {n} rows. The full version saves every row.', freeFeat: 'Free version: saved the first {n} places. The full version saves all of them.', oneMd: 'This one as Markdown (.md)', oneHtml: 'This one as a web page (.html)', oneTxt: 'This one as text (.txt)', oneDocx: 'This one as Word (.docx)', allMd: 'All as Markdown (.zip)', allHtml: 'All as web pages (.zip)', allDocx: 'All in one Word file (.docx)', listCsv: 'The list as CSV (.csv)', chatHtml: 'This chat as a web page (.html)', chatTxt: 'This chat as text (.txt)', allChats: 'Every chat as web pages (.zip)', msgsCsv: 'Every message as CSV (.csv)', fileOne: 'Save this file', fileAll: 'Every file (.zip)', mapGeo: 'GeoJSON (.geojson)', mapGpx: 'GPX (.gpx)', mapKml: 'KML for Google Earth (.kml)', mapCsv: 'CSV with coordinates (.csv)', pick: 'Choose an entry on the left.', noPreview: 'No preview for this kind of file.', print: 'Print or save as PDF', me: 'Me', files: 'Files', attachments: 'Attachments', size: 'Size', name: 'Name', type: 'Type', date: 'Date', count: 'Count', all: 'All', mapNote: 'The shapes are drawn on their own, without a map service, so no place is sent anywhere.', more: '{n} more' },
  ja: { reading: '読み込み中…', err: '問題が起きました：{m}', privacy: 'プライバシー', back: '← 別のファイルを開く', saved: '{f} を保存しました。', save: '保存', chooseFile: 'ファイルを選ぶ', chooseFolder: 'フォルダーを選ぶ', showMore: 'さらに表示', none: 'このファイルからは何も見つかりませんでした。', search: '検索…', overview: 'まとめ', shown: '{t} 件中 {n} 件を表示', csv: 'この表を CSV で（.csv）', csvSub: 'Excel・Google スプレッドシート用', xlsx: 'Excel のブック（.xlsx）', xlsxSub: 'すべての表を、表ごとのシートに', zipCsv: 'すべての表を CSV で（.zip）', zipCsvSub: '表ごとに 1 つの CSV', freeRows: '無料版のため、最初の {n} 行を保存しました。完全版ではすべての行を保存できます。', freeFeat: '無料版のため、最初の {n} か所を保存しました。完全版ではすべて保存できます。', oneMd: 'これを Markdown で（.md）', oneHtml: 'これを Web ページで（.html）', oneTxt: 'これをテキストで（.txt）', oneDocx: 'これを Word で（.docx）', allMd: 'すべてを Markdown で（.zip）', allHtml: 'すべてを Web ページで（.zip）', allDocx: 'すべてを 1 つの Word に（.docx）', listCsv: '一覧を CSV で（.csv）', chatHtml: 'このトークを Web ページで（.html）', chatTxt: 'このトークをテキストで（.txt）', allChats: 'すべてのトークを Web ページで（.zip）', msgsCsv: 'すべてのメッセージを CSV で（.csv）', fileOne: 'このファイルを保存', fileAll: 'すべてのファイル（.zip）', mapGeo: 'GeoJSON（.geojson）', mapGpx: 'GPX（.gpx）', mapKml: 'Google Earth 用 KML（.kml）', mapCsv: '座標つき CSV（.csv）', pick: '左の一覧から選んでください。', noPreview: 'この種類のファイルは表示できません。', print: '印刷・PDF に保存', me: '自分', files: 'ファイル', attachments: '添付', size: '大きさ', name: '名前', type: '種類', date: '日付', count: '件数', all: 'すべて', mapNote: '地図のサービスを使わずに形だけを描いているので、場所がどこかに送られることはありません。', more: 'ほか {n} 件' },
  de: { reading: 'Wird gelesen…', err: 'Etwas ist schiefgelaufen: {m}', privacy: 'Datenschutz', back: '← Andere Datei öffnen', saved: '{f} gespeichert.', save: 'Speichern', chooseFile: 'Dateien auswählen', chooseFolder: 'Ordner auswählen', showMore: 'Mehr anzeigen', none: 'In diesen Dateien wurde nichts gefunden.', search: 'Suchen…', overview: 'Übersicht', shown: '{n} von {t} angezeigt', csv: 'Diese Tabelle als CSV (.csv)', csvSub: 'Für Excel oder Google Tabellen', xlsx: 'Excel-Arbeitsmappe (.xlsx)', xlsxSub: 'Jede Tabelle auf einem eigenen Blatt', zipCsv: 'Alle Tabellen als CSV (.zip)', zipCsvSub: 'Eine CSV-Datei pro Tabelle', freeRows: 'Kostenlose Version: Die ersten {n} Zeilen wurden gespeichert. Die Vollversion speichert alle.', freeFeat: 'Kostenlose Version: Die ersten {n} Orte wurden gespeichert. Die Vollversion speichert alle.', oneMd: 'Dies als Markdown (.md)', oneHtml: 'Dies als Webseite (.html)', oneTxt: 'Dies als Text (.txt)', oneDocx: 'Dies als Word (.docx)', allMd: 'Alles als Markdown (.zip)', allHtml: 'Alles als Webseiten (.zip)', allDocx: 'Alles in einer Word-Datei (.docx)', listCsv: 'Die Liste als CSV (.csv)', chatHtml: 'Diesen Chat als Webseite (.html)', chatTxt: 'Diesen Chat als Text (.txt)', allChats: 'Alle Chats als Webseiten (.zip)', msgsCsv: 'Alle Nachrichten als CSV (.csv)', fileOne: 'Diese Datei speichern', fileAll: 'Alle Dateien (.zip)', mapGeo: 'GeoJSON (.geojson)', mapGpx: 'GPX (.gpx)', mapKml: 'KML für Google Earth (.kml)', mapCsv: 'CSV mit Koordinaten (.csv)', pick: 'Wählen Sie links einen Eintrag.', noPreview: 'Für diese Dateiart gibt es keine Vorschau.', print: 'Drucken oder als PDF speichern', me: 'Ich', files: 'Dateien', attachments: 'Anhänge', size: 'Größe', name: 'Name', type: 'Art', date: 'Datum', count: 'Anzahl', all: 'Alle', mapNote: 'Die Formen werden ohne Kartendienst gezeichnet, es wird also kein Ort übertragen.', more: '{n} weitere' },
  fr: { reading: 'Lecture…', err: 'Un problème est survenu : {m}', privacy: 'Confidentialité', back: '← Ouvrir un autre fichier', saved: '{f} enregistré.', save: 'Enregistrer', chooseFile: 'Choisir des fichiers', chooseFolder: 'Choisir un dossier', showMore: 'Afficher plus', none: 'Rien n’a été trouvé dans ces fichiers.', search: 'Rechercher…', overview: 'Aperçu', shown: '{n} sur {t} affichés', csv: 'Ce tableau en CSV (.csv)', csvSub: 'Pour Excel ou Google Sheets', xlsx: 'Classeur Excel (.xlsx)', xlsxSub: 'Chaque tableau sur sa propre feuille', zipCsv: 'Tous les tableaux en CSV (.zip)', zipCsvSub: 'Un fichier CSV par tableau', freeRows: 'Version gratuite : les {n} premières lignes ont été enregistrées. La version complète enregistre tout.', freeFeat: 'Version gratuite : les {n} premiers lieux ont été enregistrés. La version complète enregistre tout.', oneMd: 'Ceci en Markdown (.md)', oneHtml: 'Ceci en page web (.html)', oneTxt: 'Ceci en texte (.txt)', oneDocx: 'Ceci en Word (.docx)', allMd: 'Tout en Markdown (.zip)', allHtml: 'Tout en pages web (.zip)', allDocx: 'Tout dans un fichier Word (.docx)', listCsv: 'La liste en CSV (.csv)', chatHtml: 'Cette discussion en page web (.html)', chatTxt: 'Cette discussion en texte (.txt)', allChats: 'Toutes les discussions en pages web (.zip)', msgsCsv: 'Tous les messages en CSV (.csv)', fileOne: 'Enregistrer ce fichier', fileAll: 'Tous les fichiers (.zip)', mapGeo: 'GeoJSON (.geojson)', mapGpx: 'GPX (.gpx)', mapKml: 'KML pour Google Earth (.kml)', mapCsv: 'CSV avec coordonnées (.csv)', pick: 'Choisissez un élément à gauche.', noPreview: 'Pas d’aperçu pour ce type de fichier.', print: 'Imprimer ou enregistrer en PDF', me: 'Moi', files: 'Fichiers', attachments: 'Pièces jointes', size: 'Taille', name: 'Nom', type: 'Type', date: 'Date', count: 'Nombre', all: 'Tout', mapNote: 'Les formes sont dessinées sans service de carte : aucun lieu n’est envoyé.', more: '{n} de plus' },
  es: { reading: 'Leyendo…', err: 'Algo salió mal: {m}', privacy: 'Privacidad', back: '← Abrir otro', saved: 'Se guardó {f}.', save: 'Guardar', chooseFile: 'Elegir archivos', chooseFolder: 'Elegir una carpeta', showMore: 'Mostrar más', none: 'No se encontró nada en estos archivos.', search: 'Buscar…', overview: 'Resumen', shown: '{n} de {t} mostrados', csv: 'Esta tabla en CSV (.csv)', csvSub: 'Para Excel o Google Sheets', xlsx: 'Libro de Excel (.xlsx)', xlsxSub: 'Cada tabla en su propia hoja', zipCsv: 'Todas las tablas en CSV (.zip)', zipCsvSub: 'Un archivo CSV por tabla', freeRows: 'Versión gratuita: se guardaron las primeras {n} filas. La versión completa guarda todas.', freeFeat: 'Versión gratuita: se guardaron los primeros {n} lugares. La versión completa los guarda todos.', oneMd: 'Esto en Markdown (.md)', oneHtml: 'Esto como página web (.html)', oneTxt: 'Esto como texto (.txt)', oneDocx: 'Esto en Word (.docx)', allMd: 'Todo en Markdown (.zip)', allHtml: 'Todo como páginas web (.zip)', allDocx: 'Todo en un archivo de Word (.docx)', listCsv: 'La lista en CSV (.csv)', chatHtml: 'Este chat como página web (.html)', chatTxt: 'Este chat como texto (.txt)', allChats: 'Todos los chats como páginas web (.zip)', msgsCsv: 'Todos los mensajes en CSV (.csv)', fileOne: 'Guardar este archivo', fileAll: 'Todos los archivos (.zip)', mapGeo: 'GeoJSON (.geojson)', mapGpx: 'GPX (.gpx)', mapKml: 'KML para Google Earth (.kml)', mapCsv: 'CSV con coordenadas (.csv)', pick: 'Elige una entrada a la izquierda.', noPreview: 'No hay vista previa para este tipo de archivo.', print: 'Imprimir o guardar como PDF', me: 'Yo', files: 'Archivos', attachments: 'Adjuntos', size: 'Tamaño', name: 'Nombre', type: 'Tipo', date: 'Fecha', count: 'Cantidad', all: 'Todo', mapNote: 'Las formas se dibujan sin un servicio de mapas, así que ningún lugar se envía a ninguna parte.', more: '{n} más' },
  pt: { reading: 'Lendo…', err: 'Algo deu errado: {m}', privacy: 'Privacidade', back: '← Abrir outro', saved: '{f} salvo.', save: 'Salvar', chooseFile: 'Escolher arquivos', chooseFolder: 'Escolher uma pasta', showMore: 'Mostrar mais', none: 'Nada foi encontrado nestes arquivos.', search: 'Pesquisar…', overview: 'Resumo', shown: '{n} de {t} mostrados', csv: 'Esta tabela em CSV (.csv)', csvSub: 'Para Excel ou Google Planilhas', xlsx: 'Pasta de trabalho do Excel (.xlsx)', xlsxSub: 'Cada tabela em sua própria planilha', zipCsv: 'Todas as tabelas em CSV (.zip)', zipCsvSub: 'Um arquivo CSV por tabela', freeRows: 'Versão gratuita: as primeiras {n} linhas foram salvas. A versão completa salva todas.', freeFeat: 'Versão gratuita: os primeiros {n} lugares foram salvos. A versão completa salva todos.', oneMd: 'Isto em Markdown (.md)', oneHtml: 'Isto como página web (.html)', oneTxt: 'Isto como texto (.txt)', oneDocx: 'Isto em Word (.docx)', allMd: 'Tudo em Markdown (.zip)', allHtml: 'Tudo como páginas web (.zip)', allDocx: 'Tudo em um arquivo do Word (.docx)', listCsv: 'A lista em CSV (.csv)', chatHtml: 'Esta conversa como página web (.html)', chatTxt: 'Esta conversa como texto (.txt)', allChats: 'Todas as conversas como páginas web (.zip)', msgsCsv: 'Todas as mensagens em CSV (.csv)', fileOne: 'Salvar este arquivo', fileAll: 'Todos os arquivos (.zip)', mapGeo: 'GeoJSON (.geojson)', mapGpx: 'GPX (.gpx)', mapKml: 'KML para o Google Earth (.kml)', mapCsv: 'CSV com coordenadas (.csv)', pick: 'Escolha um item à esquerda.', noPreview: 'Não há prévia para este tipo de arquivo.', print: 'Imprimir ou salvar como PDF', me: 'Eu', files: 'Arquivos', attachments: 'Anexos', size: 'Tamanho', name: 'Nome', type: 'Tipo', date: 'Data', count: 'Quantidade', all: 'Tudo', mapNote: 'As formas são desenhadas sem um serviço de mapas, então nenhum lugar é enviado.', more: 'mais {n}' },
  ko: { reading: '읽는 중…', err: '문제가 생겼습니다: {m}', privacy: '개인정보', back: '← 다른 파일 열기', saved: '{f}을(를) 저장했습니다.', save: '저장', chooseFile: '파일 선택', chooseFolder: '폴더 선택', showMore: '더 보기', none: '이 파일들에서 아무것도 찾지 못했습니다.', search: '검색…', overview: '요약', shown: '{t}개 중 {n}개 표시', csv: '이 표를 CSV로(.csv)', csvSub: 'Excel이나 Google 스프레드시트용', xlsx: 'Excel 통합 문서(.xlsx)', xlsxSub: '표마다 시트 하나씩', zipCsv: '모든 표를 CSV로(.zip)', zipCsvSub: '표마다 CSV 파일 하나', freeRows: '무료 버전이라 처음 {n}행만 저장했습니다. 정식 버전은 모든 행을 저장합니다.', freeFeat: '무료 버전이라 처음 {n}곳만 저장했습니다. 정식 버전은 모두 저장합니다.', oneMd: '이 항목을 Markdown으로(.md)', oneHtml: '이 항목을 웹 페이지로(.html)', oneTxt: '이 항목을 텍스트로(.txt)', oneDocx: '이 항목을 Word로(.docx)', allMd: '모두 Markdown으로(.zip)', allHtml: '모두 웹 페이지로(.zip)', allDocx: '모두 Word 파일 하나로(.docx)', listCsv: '목록을 CSV로(.csv)', chatHtml: '이 대화를 웹 페이지로(.html)', chatTxt: '이 대화를 텍스트로(.txt)', allChats: '모든 대화를 웹 페이지로(.zip)', msgsCsv: '모든 메시지를 CSV로(.csv)', fileOne: '이 파일 저장', fileAll: '모든 파일(.zip)', mapGeo: 'GeoJSON(.geojson)', mapGpx: 'GPX(.gpx)', mapKml: 'Google 어스용 KML(.kml)', mapCsv: '좌표가 있는 CSV(.csv)', pick: '왼쪽 목록에서 고르세요.', noPreview: '이 종류의 파일은 미리 볼 수 없습니다.', print: '인쇄 또는 PDF로 저장', me: '나', files: '파일', attachments: '첨부', size: '크기', name: '이름', type: '종류', date: '날짜', count: '개수', all: '전체', mapNote: '지도 서비스 없이 모양만 그리므로 어떤 장소도 외부로 보내지 않습니다.', more: '{n}개 더' },
};

export const fmtN = (v) => (typeof v === 'number' ? v.toLocaleString(LANG === 'ja' ? 'ja-JP' : undefined, { maximumFractionDigits: 2 }) : v);
export const fmtSize = (n) => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB');
export function fmtMoney(v, cur) { try { return new Intl.NumberFormat(LANG === 'ja' ? 'ja-JP' : undefined, cur ? { style: 'currency', currency: cur } : { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v); } catch (e) { return (cur ? cur + ' ' : '') + v.toFixed(2); } }
const asDate = (d) => (d instanceof Date ? d : d ? new Date(d) : null);
export const fmtDate = (d, time = true) => { d = asDate(d); if (!d || isNaN(d)) return ''; return time ? d.toLocaleString(LANG === 'ja' ? 'ja-JP' : undefined, { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString(LANG === 'ja' ? 'ja-JP' : undefined, { year: 'numeric', month: 'short', day: 'numeric' }); };
const cellText = (c, v) => { if (v == null) return ''; if (v instanceof Date) return c.time === false ? ymd(v) : isNaN(v) ? '' : v.toISOString().replace('T', ' ').slice(0, 16); return String(v); };

const CSS = `#viewer{max-width:1240px;margin:0 auto;padding:14px 16px 40px;width:100%}
.dv-tabs{display:flex;gap:4px;flex-wrap:wrap;border-bottom:1px solid var(--line);margin:0 0 14px}.dv-tabs button{border:0;background:none;padding:9px 13px;font:inherit;color:var(--muted);cursor:pointer;border-bottom:2px solid transparent;margin-bottom:-1px}.dv-tabs button.on{color:var(--ink);border-bottom-color:var(--accent);font-weight:600}
.dv-top{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:12px}.dv-top .sep{flex:1}.dv-in{padding:7px 10px;border:1px solid var(--line);border-radius:9px;font:inherit;background:var(--bg);color:var(--ink);min-width:220px}
.dv-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:10px;margin:0 0 14px}.dv-tiles div{background:var(--paper);border:1px solid var(--line);border-radius:12px;padding:10px 13px}.dv-tiles b{display:block;font-size:21px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dv-tiles span{color:var(--muted);font-size:12.5px}
.dv-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(340px,1fr));gap:14px}.dv-card{background:var(--paper);border:1px solid var(--line);border-radius:14px;padding:13px 15px;min-width:0}.dv-card h3{margin:0 0 8px;font-size:15px}
.dv-rank{margin:0;padding:0;list-style:none}.dv-rank li{position:relative;display:flex;gap:8px;padding:3px 0;font-size:14px}.dv-rank .n{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;z-index:1}.dv-rank .v{color:var(--muted);font-variant-numeric:tabular-nums;z-index:1}.dv-rank i{position:absolute;left:0;top:3px;bottom:3px;background:var(--accent-soft);border-radius:4px}
.dv-scroll{overflow:auto;max-height:68vh;border:1px solid var(--line);border-radius:12px;background:var(--paper)}table.dv-t{border-collapse:collapse;width:100%;font-size:13.5px}.dv-t th,.dv-t td{padding:6px 10px;border-bottom:1px solid var(--line);text-align:left;vertical-align:top}.dv-t th{position:sticky;top:0;background:var(--hdr,var(--bg));font-weight:600;font-size:12.5px;cursor:pointer;white-space:nowrap;z-index:1}.dv-t td{max-width:420px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dv-t td.num{text-align:right;font-variant-numeric:tabular-nums}.dv-t tr.sel td{background:var(--accent-soft)}.dv-t td.wrap{white-space:normal}
.dv-split{display:grid;grid-template-columns:minmax(240px,340px) 1fr;gap:14px;min-height:62vh}.dv-list{border:1px solid var(--line);border-radius:12px;background:var(--paper);overflow:auto;max-height:74vh}.dv-list .q{position:sticky;top:0;background:var(--paper);padding:8px;border-bottom:1px solid var(--line)}.dv-list .q input{width:100%;min-width:0}
.dv-list ul{list-style:none;margin:0;padding:0}.dv-list li{padding:8px 12px;border-bottom:1px solid var(--line);cursor:pointer;display:flex;flex-direction:column;gap:2px}.dv-list li:hover{background:var(--bg)}.dv-list li.on{background:var(--accent-soft)}.dv-list li b{font-weight:600;font-size:14px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.dv-list li small{color:var(--muted);font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dv-detail{border:1px solid var(--line);border-radius:12px;background:var(--paper);padding:14px 18px;overflow:auto;max-height:74vh;min-width:0}.dv-detail h2{margin:0 0 6px;font-size:19px}.dv-meta{display:grid;grid-template-columns:max-content 1fr;gap:3px 12px;font-size:13px;color:var(--muted);margin:6px 0 12px}.dv-meta b{font-weight:500;color:var(--ink);word-break:break-word}
.dv-body{white-space:pre-wrap;word-break:break-word;font-size:14.5px;line-height:1.6}.dv-frame{width:100%;border:0;min-height:300px;background:#fff;border-radius:8px}.dv-imgs{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0}.dv-imgs img{max-width:220px;max-height:220px;border-radius:8px;border:1px solid var(--line);object-fit:cover}
.dv-att{display:flex;flex-direction:column;gap:6px;margin-top:10px}.dv-att button{align-self:flex-start}
.dv-chat{display:flex;flex-direction:column;gap:6px}.dv-day{align-self:center;font-size:12px;color:var(--muted);background:var(--bg);padding:2px 10px;border-radius:10px;margin:8px 0}.dv-msg{max-width:75%;align-self:flex-start;background:var(--bg);border:1px solid var(--line);border-radius:14px;padding:7px 11px}.dv-msg.me{align-self:flex-end;background:var(--accent-soft)}.dv-msg .who{font-size:12px;font-weight:600;color:var(--accent)}.dv-msg .tx{white-space:pre-wrap;word-break:break-word;font-size:14.5px}.dv-msg .tm{font-size:11px;color:var(--muted);text-align:right}.dv-msg img{max-width:240px;border-radius:8px;display:block;margin-top:4px}
.dv-map{width:100%;height:auto;max-height:66vh;background:var(--bg);border:1px solid var(--line);border-radius:12px}.dv-pre{white-space:pre-wrap;word-break:break-word;font:12.5px/1.5 Consolas,monospace;background:var(--bg);padding:10px;border-radius:8px;max-height:60vh;overflow:auto}
.dv-note{background:var(--accent-soft);border-radius:10px;padding:8px 12px;font-size:13.5px;margin:0 0 12px}.dv-cols{display:flex;gap:12px;overflow-x:auto;align-items:flex-start;padding-bottom:10px}.dv-col{flex:0 0 270px;background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:8px}.dv-col h3{font-size:14px;margin:4px 6px 8px}.dv-col .cd{background:var(--paper);border:1px solid var(--line);border-radius:10px;padding:8px 10px;margin-bottom:7px;font-size:13.5px;cursor:pointer}.dv-col .cd small{display:block;color:var(--muted);margin-top:3px}.dv-lab{display:inline-block;font-size:11px;padding:1px 7px;border-radius:8px;margin:2px 3px 0 0;color:#fff}
.dv-menu{position:fixed;z-index:60}
@media (max-width:760px){.dv-split{grid-template-columns:1fr}}`;

/** Bar chart (SVG). data: [[label, value]] */
export function bars(data, title, fmt = (v) => fmtN(Math.round(v * 10) / 10), h = 170) {
  const max = Math.max(1, ...data.map((d) => d[1])), w = 640, bw = w / Math.max(1, data.length);
  const step = Math.max(1, Math.ceil(data.length / 13));
  const box = el('div', { class: 'dv-chart' });
  box.innerHTML = `<svg viewBox="0 0 ${w} ${h + 22}" width="100%" role="img" aria-label="${escHtml(title)}">${data.map(([k, v], i) => { const bh = (v / max) * h; return `<rect x="${i * bw + 1}" y="${h - bh}" width="${Math.max(1, bw - 2)}" height="${bh}" rx="2" fill="var(--accent)"><title>${escHtml(k)}: ${escHtml(fmt(v))}</title></rect>${i % step === 0 ? `<text x="${i * bw + bw / 2}" y="${h + 15}" font-size="11" text-anchor="middle" fill="var(--muted)">${escHtml(String(k).slice(0, 10))}</text>` : ''}`; }).join('')}</svg>`;
  return box;
}
export function ranked(title, rows, fmt = fmtN) {
  const top = Math.max(1, ...rows.map((r) => r[1]));
  return el('div', { class: 'dv-card' }, el('h3', {}, title), el('ol', { class: 'dv-rank' }, ...rows.map(([n, v], k) => el('li', {}, el('span', { class: 'n', title: n }, `${k + 1}. ${n}`), el('span', { class: 'v' }, fmt(v)), el('i', { style: `width:${(v / top) * 100}%` })))));
}
export function menuAt(anchor, items) {
  const old = document.getElementById('dvMenu'); if (old) { old.remove(); return; }
  const menu = el('div', { class: 'menu dv-menu', id: 'dvMenu' }, ...items.filter(Boolean).map(([l, s, fn, locked]) => el('button', { onclick: () => { menu.remove(); fn(); } }, l, locked ? ` · ${FULL_BADGE}` : '', s ? el('small', {}, s) : null)));
  const r = anchor.getBoundingClientRect(); menu.style.top = r.bottom + 6 + 'px'; menu.style.right = Math.max(8, innerWidth - r.right) + 'px';
  document.body.append(menu);
  setTimeout(() => document.addEventListener('click', function off(e) { if (!menu.contains(e.target)) { menu.remove(); document.removeEventListener('click', off); } }), 0);
}
const HTML_HEAD = (title) => `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escHtml(title)}</title><style>body{font:15px/1.6 system-ui,'Segoe UI',sans-serif;max-width:860px;margin:24px auto;padding:0 18px;color:#1d2129}h1{font-size:22px}.meta{color:#6b7280;font-size:13px}.msg{margin:6px 0;padding:6px 10px;border-radius:12px;background:#f3f4f6;max-width:80%}.me{margin-left:auto;background:#dbeafe}.who{font-weight:600;font-size:12.5px;color:#2563eb}.tm{font-size:11px;color:#6b7280}img{max-width:100%}table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:4px 8px}hr{border:0;border-top:1px solid #e5e7eb;margin:24px 0}</style></head><body>`;
// pictures that are only on the web are named, not loaded (the frame may not reach the network)
const webPics = (h) => String(h).replace(/<img\b[^>]*?\bsrc="(?!data:|blob:)([^"]*)"[^>]*>/gi, (m, u) => `<span style="color:#6b7280;border:1px solid #ddd;border-radius:6px;padding:2px 8px;display:inline-block">🖼 ${u.split(/[?#]/)[0].split('/').pop() || 'image'}</span>`);
const frameDoc = (html) => `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; font-src data:"><style>body{font:15px/1.6 system-ui,'Segoe UI',sans-serif;margin:8px;color:#1d2129;word-break:break-word}img{max-width:100%;height:auto}pre{white-space:pre-wrap}table{border-collapse:collapse}td,th{border:1px solid #ddd;padding:3px 6px}</style></head><body>${webPics(html)}</body></html>`;

export function startApp(cfg) {
  const T = {}; for (const l of LANGS) T[l] = { ...B[l], ...(cfg.T[l] || {}) };
  for (const l of LANGS) if (l !== 'en' && l !== 'ja') for (const k of Object.keys(cfg.T.en)) if (!(k in B[l])) T[l][k] = cfg.T.en[k]; // app words: English for the other five
  withPro(T, cfg.name);
  const t = makeT(T);
  const pro = makePro({ sku: cfg.key + '_full', storeId: cfg.storeId || '', key: cfg.key + '-pro', live: !!cfg.live });
  const nudge = makeNudge({ app: cfg.name, storeId: cfg.storeId || '', key: cfg.key, lang: LANG, where: () => pro.where(), listed: !!cfg.live });
  $('ver').textContent = 'v' + cfg.version;
  const free = { rows: 100, points: 25, ...(cfg.free || {}) };
  const full = () => !pro.live() || pro.has();
  const show = (id) => { $('start').hidden = id !== 'start'; $('busy').hidden = id !== 'busy'; $('viewer').hidden = id !== 'viewer'; $('backBtn').hidden = id !== 'viewer'; $('main').hidden = id === 'viewer'; $('foot').hidden = id === 'viewer'; };
  const busy = (m, p) => { show('busy'); $('busyText').textContent = m || t('reading'); $('bar').hidden = p === undefined; $('bar').value = p || 0; };
  const alertBox = (m) => { $('msg').textContent = m || ''; $('msg').hidden = !m; };
  const toast = (m) => { const d = el('div', { class: 'toast', role: 'status' }, m); document.body.append(d); setTimeout(() => d.remove(), 6000); };
  let model = null, tab = 0; const state = {};
  const lock = (fn) => (...a) => { if (!full()) { showPro(pro, t, () => { render(); fn(...a); }); return; } return fn(...a); };
  const toBlob = (x, type) => (x instanceof Blob ? x : new Blob([typeof x === 'string' ? x : x], { type: type || (typeof x === 'string' ? 'text/plain;charset=utf-8' : 'application/octet-stream') }));
  const save = (name, data, type) => { download(safeName(name.replace(/\.[^.]+$/, '')) + (name.match(/\.[^.]+$/) || [''])[0], toBlob(data, type)); toast(t('saved', { f: name })); nudge.success(); };
  const zipSave = (name, files) => { const z = {}; const used = new Set(); for (let [n, d] of files) { n = n.split('/').map((p) => safeName(p)).join('/'); let m = n, k = 2; while (used.has(m.toLowerCase())) m = n.replace(/(\.[^.]+)?$/, ` (${k++})$1`); used.add(m.toLowerCase()); z[m] = typeof d === 'string' ? strToU8(d) : d; } save(name, new Blob([zipSync(z, { level: 6 })], { type: 'application/zip' })); };
  const ctx = { t, LANG, full, lock, toast, save, zipSave, busy, pro, nudge, rerender: () => render(), get model() { return model; }, fmtN, fmtDate, fmtMoney, fmtSize, bars, ranked, el };
  if (!$('dvCss')) document.head.append(el('style', { id: 'dvCss' }, CSS));

  async function open(list) {
    alertBox(''); if (!list.length) return;
    busy(t('reading'));
    try {
      const m = await cfg.parse(list, ctx);
      if (!m || !m.sections || !m.sections.some((s) => s)) { show('start'); alertBox(cfg.noneText ? t(cfg.noneText) : t('none')); return; }
      m.sections = m.sections.filter(Boolean); model = m; tab = 0; for (const k of Object.keys(state)) delete state[k];
      $('docname').textContent = m.title || '';
      show('viewer'); render(); nudge.success();
      if (m.warnings) for (const w of m.warnings) setTimeout(() => toast(w), 500);
    } catch (e) { console.warn(e); show('start'); alertBox(e.userMessage || t('err', { m: e.message || String(e) })); }
  }
  function render() {
    if (!model) return;
    const root = $('viewer'); root.replaceChildren();
    if (model.sections.length > 1) root.append(el('div', { class: 'dv-tabs', role: 'tablist' }, ...model.sections.map((s, i) => el('button', { class: i === tab ? 'on' : '', role: 'tab', onclick: () => { tab = i; render(); } }, s.title || t('overview')))));
    if (!full() && cfg.T.en.freeNote) root.append(el('p', { class: 'dv-note' }, t('freeNote'), ' ', el('button', { class: 'link', onclick: lock(() => {}) }, t('proBuy'))));
    const sec = model.sections[tab]; const box = el('div'); root.append(box);
    const st = (state[tab] ||= {});
    try { ({ overview: renderOverview, table: renderTable, items: renderItems, threads: renderThreads, files: renderFiles, map: renderMap, columns: renderColumns, custom: (b, s) => s.render(b, ctx, st) })[sec.kind](box, sec, st); }
    catch (e) { console.warn(e); box.append(el('p', { class: 'msg' }, t('err', { m: e.message }))); }
  }
  const saveBtn = (items) => el('button', { class: 'btn', onclick: (e) => menuAt(e.currentTarget, items) }, t('save') + ' ▾');
  ctx.saveBtn = saveBtn;
  const extra = (sec) => (sec.actions || []).map(([l, s, fn, needsFull]) => [l, s, needsFull ? lock(() => fn(ctx)) : () => fn(ctx), needsFull && !full()]);

  function renderOverview(box, sec) {
    if (sec.tiles?.length) box.append(el('div', { class: 'dv-tiles' }, ...sec.tiles.map(([l, v]) => el('div', {}, el('b', { title: String(v) }, fmtN(v)), el('span', {}, l)))));
    if (sec.notes) for (const n of sec.notes) box.append(el('p', { class: 'small', style: 'color:var(--muted)' }, n));
    const cards = [];
    for (const c of sec.charts || []) cards.push(el('div', { class: 'dv-card' }, el('h3', {}, c.title), bars(c.data, c.title, c.fmt)));
    for (const r of sec.lists || []) cards.push(ranked(r.title, r.rows, r.fmt));
    if (cards.length) box.append(el('div', { class: 'dv-grid' }, ...cards));
    if (sec.actions) box.prepend(el('div', { class: 'dv-top' }, el('span', { class: 'sep' }), saveBtn(extra(sec))));
  }

  // ---- table
  function tableCsv(sec, rows) { return toCsv([sec.cols.map((c) => c.label), ...rows.map((r) => sec.cols.map((c) => cellText(c, r[c.k])))]); }
  function filtered(sec, st) {
    let rows = sec.rows;
    if (st.q) { const q = st.q.toLowerCase(); rows = rows.filter((r) => sec.cols.some((c) => cellText(c, r[c.k]).toLowerCase().includes(q))); }
    if (st.sort != null) { const c = sec.cols[st.sort]; const dir = st.desc ? -1 : 1; rows = [...rows].sort((a, b) => { const x = a[c.k], y = b[c.k]; if (x == null || x === '') return 1; if (y == null || y === '') return -1; return (x instanceof Date || typeof x === 'number' ? x - y : String(x).localeCompare(String(y), undefined, { numeric: true })) * dir; }); }
    return rows;
  }
  function saveTables(kind) {
    const tabs = model.sections.filter((s) => s.kind === 'table');
    if (kind === 'xlsx') {
      const sheets = tabs.map((s) => ({ name: s.title, rows: [s.cols.map((c) => c.label), ...s.rows.map((r) => s.cols.map((c) => { const v = r[c.k]; return v instanceof Date ? (isNaN(v) ? '' : c.time === false ? ymd(v) : ymd(v) + ' ' + v.toTimeString().slice(0, 5)) : v ?? ''; }))], dateCols: s.cols.map((c, i) => (c.time === false ? i : -1)).filter((i) => i >= 0) }));
      save(`${cfg.name} ${ymd(new Date())}.xlsx`, new Blob([xlsx(sheets, zipSync)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    } else zipSave(`${cfg.name} CSV ${ymd(new Date())}.zip`, tabs.map((s) => [s.title + '.csv', tableCsv(s, s.rows)]));
  }
  function renderTable(box, sec, st) {
    st.shown ||= 300;
    const q = el('input', { class: 'dv-in', type: 'search', placeholder: t('search'), value: st.q || '' }); let timer;
    q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { st.q = q.value; st.shown = 300; draw(); }, 220); };
    const saveCsv = () => { const rows = filtered(sec, st); const n = full() ? rows.length : Math.min(rows.length, free.rows); save(`${safeName(sec.title)}.csv`, tableCsv(sec, rows.slice(0, n))); if (n < rows.length) setTimeout(() => toast(t('freeRows', { n: free.rows })), 300); };
    const many = model.sections.filter((s) => s.kind === 'table').length > 1;
    box.append(el('div', { class: 'dv-top' }, q, ...(sec.tools || []).map((f) => f(ctx, st, () => draw())), el('span', { class: 'sep' }), saveBtn([[t('csv'), t('csvSub'), saveCsv], [t('xlsx'), t('xlsxSub'), lock(() => saveTables('xlsx')), !full()], many ? [t('zipCsv'), t('zipCsvSub'), lock(() => saveTables('zip')), !full()] : null, ...extra(sec)])));
    if (sec.note) box.append(el('p', { class: 'small', style: 'color:var(--muted);margin:0 0 8px' }, sec.note));
    const info = el('p', { class: 'small', style: 'color:var(--muted);margin:0 0 6px' }); const wrap = el('div', { class: 'dv-scroll' }); const moreBox = el('div');
    box.append(info, wrap, moreBox);
    function draw() {
      const rows = filtered(sec, st);
      info.textContent = t('shown', { n: fmtN(Math.min(st.shown, rows.length)), t: fmtN(rows.length) });
      const head = el('tr', {}, ...sec.cols.map((c, i) => el('th', { onclick: () => { st.desc = st.sort === i ? !st.desc : !!(c.num || c.date); st.sort = i; draw(); } }, c.label, st.sort === i ? (st.desc ? ' ▼' : ' ▲') : '')));
      const body = rows.slice(0, st.shown).map((r) => el('tr', { onclick: sec.onRow ? () => sec.onRow(r, ctx) : null }, ...sec.cols.map((c) => { const v = r[c.k]; const s = c.fmt ? c.fmt(v, r) : v instanceof Date ? (c.time === false ? fmtDate(v, false) : fmtDate(v)) : typeof v === 'number' ? fmtN(v) : String(v ?? ''); return el('td', { class: (c.num || typeof v === 'number' ? 'num' : '') + (c.wrap ? ' wrap' : ''), title: s.length > 40 ? s : null }, s); })));
      wrap.replaceChildren(el('table', { class: 'dv-t' }, el('thead', {}, head), el('tbody', {}, ...body)));
      moreBox.replaceChildren(rows.length > st.shown ? el('button', { class: 'btn', style: 'margin-top:8px', onclick: () => { st.shown += 1000; draw(); } }, t('showMore')) : '');
    }
    draw();
  }

  // ---- items (notes, posts, highlights …)
  const itemText = (it) => [it.title, it.sub, it.meta?.map((m) => m[1]).join(' '), it.text ?? (it.md != null ? it.md : htmlText(it.html))].join(' ').toLowerCase();
  const itemHtml = (it) => it.html ?? (it.md != null ? mdToHtml(it.md).html : `<p style="white-space:pre-wrap">${escHtml(it.text || '')}</p>`);
  const itemMd = (it) => `# ${(it.title || '').trim()}\n\n${(it.meta || []).map(([k, v]) => `- ${k}: ${v}`).join('\n')}${it.meta?.length ? '\n\n' : ''}${it.md ?? it.text ?? htmlText(it.html)}\n`;
  const itemTxt = (it) => `${(it.title || '').trim()}\n${(it.meta || []).map(([k, v]) => `${k}: ${v}`).join('\n')}\n\n${it.text ?? (it.md != null ? it.md : htmlText(it.html))}\n`;
  const imgData = (im) => `data:${im.type || 'image/jpeg'};base64,${btoa(Array.from(im.data, (c) => String.fromCharCode(c)).join(''))}`;
  const itemPage = (it) => `<h1>${escHtml((it.title || '').trim())}</h1>${(it.meta || []).length ? `<p class="meta">${it.meta.map(([k, v]) => `${escHtml(k)}: ${escHtml(v)}`).join('<br>')}</p>` : ''}${itemHtml(it)}${(it.images || []).filter((im) => im.data && SHOWABLE.test(im.type || '')).map((im) => `<p><img src="${imgData(im)}" alt="${escHtml(im.name || '')}"></p>`).join('')}`;
  function renderItems(box, sec, st) {
    const list = el('ul'); const detail = el('div', { class: 'dv-detail' }, el('p', { class: 'small', style: 'color:var(--muted)' }, t('pick')));
    const q = el('input', { class: 'dv-in', type: 'search', placeholder: t('search'), value: st.q || '' }); let timer;
    const cur = () => sec.items[st.sel ?? -1];
    const fn = (it) => safeName(it.file || it.title || 'item');
    const saves = [
      [t('oneMd'), '', () => { const it = cur(); if (it) save(fn(it) + '.md', itemMd(it)); }],
      [t('oneHtml'), '', () => { const it = cur(); if (it) save(fn(it) + '.html', HTML_HEAD(it.title) + itemPage(it) + '</body></html>'); }],
      [t('oneTxt'), '', () => { const it = cur(); if (it) save(fn(it) + '.txt', itemTxt(it)); }],
      [t('allMd'), '', lock(() => zipSave(`${cfg.name} ${ymd(new Date())}.zip`, sec.items.map((it) => [(it.folder ? it.folder + '/' : '') + fn(it) + '.md', itemMd(it)]))), !full()],
      [t('allHtml'), '', lock(() => zipSave(`${cfg.name} web ${ymd(new Date())}.zip`, sec.items.map((it) => [(it.folder ? it.folder + '/' : '') + fn(it) + '.html', HTML_HEAD(it.title) + itemPage(it) + '</body></html>']))), !full()],
      sec.listCols ? [t('listCsv'), '', lock(() => save(`${safeName(sec.title)}.csv`, toCsv([sec.listCols.map((c) => c[0]), ...sec.items.map((it) => sec.listCols.map((c) => c[1](it)))]))), !full()] : null,
      ...extra(sec),
    ];
    box.append(el('div', { class: 'dv-top' }, ...(sec.tools || []).map((f) => f(ctx, st, () => draw())), el('span', { class: 'sep' }), saveBtn(saves)));
    box.append(el('div', { class: 'dv-split' }, el('div', { class: 'dv-list' }, el('div', { class: 'q' }, q), list), detail));
    q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { st.q = q.value; draw(); }, 200); };
    function draw() {
      const qq = (st.q || '').toLowerCase(); let n = 0; list.replaceChildren();
      sec.items.forEach((it, i) => { if (qq && !itemText(it).includes(qq)) return; if (n++ > 2000) return; list.append(el('li', { class: st.sel === i ? 'on' : '', onclick: () => { st.sel = i; draw(); showItem(); } }, el('b', {}, it.title || '—'), it.sub ? el('small', {}, it.sub) : null)); });
    }
    function showItem() {
      const it = cur(); if (!it) return;
      const parts = [el('h2', {}, (it.title || '').trim())];
      if (it.meta?.length) parts.push(el('div', { class: 'dv-meta' }, ...it.meta.flatMap(([k, v]) => [el('span', {}, k), el('b', {}, String(v))])));
      if (it.html != null || it.md != null) { const f = el('iframe', { class: 'dv-frame', style: 'min-height:40px', sandbox: 'allow-same-origin', srcdoc: frameDoc(itemHtml(it)) }); f.onload = () => { try { f.style.height = Math.min(4000, f.contentDocument.body.scrollHeight + 30) + 'px'; } catch (e) {} }; parts.push(f); }
      else parts.push(el('div', { class: 'dv-body' }, it.text || ''));
      const imgs = (it.images || []).filter((im) => im.data && SHOWABLE.test(im.type || ''));
      if (imgs.length) parts.push(el('div', { class: 'dv-imgs' }, ...imgs.map((im) => el('img', { src: URL.createObjectURL(new Blob([im.data], { type: im.type })), alt: im.name || '', title: im.name || '' }))));
      const atts = [...(it.images || []), ...(it.files || [])].filter((f) => f.data);
      if (atts.length) parts.push(el('div', { class: 'dv-att' }, el('b', {}, t('attachments')), ...atts.map((f) => el('button', { class: 'btn', onclick: () => save(f.name, new Blob([f.data], { type: f.type })) }, `${f.name} (${fmtSize(f.data.length)})`))));
      if (it.extra) parts.push(it.extra(ctx));
      detail.replaceChildren(...parts);
    }
    draw(); if (st.sel == null && sec.items.length) st.sel = 0; draw(); showItem();
  }

  // ---- threads (chats)
  const msgTime = (m) => (m.time instanceof Date && !isNaN(m.time) ? m.time : null);
  function threadPage(th) {
    let day = ''; const out = [`<h1>${escHtml(th.title)}</h1>${th.sub ? `<p class="meta">${escHtml(th.sub)}</p>` : ''}`];
    for (const m of th.messages) { const d = msgTime(m); const dd = d ? ymd(d) : ''; if (dd && dd !== day) { day = dd; out.push(`<h3>${dd}</h3>`); } out.push(`<div class="msg${m.me ? ' me' : ''}"><div class="who">${escHtml(m.from || '')}</div><div>${escHtml(m.text || '').replace(/\n/g, '<br>')}${(m.files || []).map((f) => `<div>📎 ${escHtml(f.name)}</div>`).join('')}</div><div class="tm">${d ? d.toTimeString().slice(0, 5) : ''}</div></div>`); }
    return HTML_HEAD(th.title) + out.join('') + '</body></html>';
  }
  const threadTxt = (th) => `${th.title}\n\n` + th.messages.map((m) => `[${msgTime(m) ? msgTime(m).toISOString().replace('T', ' ').slice(0, 16) : ''}] ${m.from || ''}: ${m.text || ''}${(m.files || []).map((f) => ` [${f.name}]`).join('')}`).join('\n') + '\n';
  function renderThreads(box, sec, st) {
    const list = el('ul'); const detail = el('div', { class: 'dv-detail' }, el('p', { class: 'small', style: 'color:var(--muted)' }, t('pick')));
    const q = el('input', { class: 'dv-in', type: 'search', placeholder: t('search'), value: st.q || '' }); let timer;
    const cur = () => sec.threads[st.sel ?? -1];
    const saves = [
      [t('chatHtml'), '', () => { const th = cur(); if (th) save(safeName(th.title) + '.html', threadPage(th)); }],
      [t('chatTxt'), '', () => { const th = cur(); if (th) save(safeName(th.title) + '.txt', threadTxt(th)); }],
      [t('allChats'), '', lock(() => zipSave(`${cfg.name} ${ymd(new Date())}.zip`, sec.threads.map((th) => [safeName(th.title) + '.html', threadPage(th)]))), !full()],
      [t('msgsCsv'), '', lock(() => save(`${cfg.name} messages.csv`, toCsv([['chat', 'time', 'from', 'text', 'files'], ...sec.threads.flatMap((th) => th.messages.map((m) => [th.title, msgTime(m) ? msgTime(m).toISOString() : '', m.from || '', m.text || '', (m.files || []).map((f) => f.name).join('; ')]))]))), !full()],
      ...extra(sec),
    ];
    box.append(el('div', { class: 'dv-top' }, el('span', { class: 'sep' }), saveBtn(saves)));
    box.append(el('div', { class: 'dv-split' }, el('div', { class: 'dv-list' }, el('div', { class: 'q' }, q), list), detail));
    q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { st.q = q.value; draw(); }, 200); };
    function draw() {
      const qq = (st.q || '').toLowerCase(); list.replaceChildren();
      sec.threads.forEach((th, i) => { if (qq && !th.title.toLowerCase().includes(qq) && !th.messages.some((m) => (m.text || '').toLowerCase().includes(qq))) return; const last = th.messages[th.messages.length - 1]; list.append(el('li', { class: st.sel === i ? 'on' : '', onclick: () => { st.sel = i; draw(); showThread(); } }, el('b', {}, th.title), el('small', {}, `${fmtN(th.messages.length)} · ${last && msgTime(last) ? fmtDate(msgTime(last), false) : ''}`))); });
    }
    function showThread() {
      const th = cur(); if (!th) return; const qq = (st.q || '').toLowerCase();
      let day = ''; const items = [];
      const msgs = th.messages.length > 3000 && !qq ? th.messages.slice(-3000) : th.messages;
      for (const m of msgs) {
        if (qq && !(m.text || '').toLowerCase().includes(qq)) continue;
        const d = msgTime(m); const dd = d ? fmtDate(d, false) : ''; if (dd && dd !== day) { day = dd; items.push(el('div', { class: 'dv-day' }, dd)); }
        const imgs = (m.files || []).filter((f) => f.data && SHOWABLE.test(f.type || ''));
        items.push(el('div', { class: 'dv-msg' + (m.me ? ' me' : '') }, !m.me && m.from ? el('div', { class: 'who' }, m.from) : null, el('div', { class: 'tx' }, m.text || ''), ...imgs.map((f) => el('img', { src: URL.createObjectURL(new Blob([f.data], { type: f.type })), alt: f.name })), ...(m.files || []).filter((f) => !imgs.includes(f)).map((f) => el('div', { class: 'small' }, '📎 ' + f.name)), el('div', { class: 'tm' }, d ? d.toTimeString().slice(0, 5) : '')));
      }
      detail.replaceChildren(el('h2', {}, th.title), th.sub ? el('p', { class: 'small', style: 'color:var(--muted)' }, th.sub) : '', el('div', { class: 'dv-chat' }, ...items));
      detail.scrollTop = qq ? 0 : detail.scrollHeight;
    }
    if (st.sel == null && sec.threads.length) st.sel = 0; draw(); showThread();
  }

  // ---- files
  function renderFiles(box, sec, st) {
    const detail = el('div', { class: 'dv-detail' }, el('p', { class: 'small', style: 'color:var(--muted)' }, t('pick')));
    const q = el('input', { class: 'dv-in', type: 'search', placeholder: t('search'), value: st.q || '' }); let timer;
    const dataOf = async (f) => f.data || (f.get ? await f.get() : null);
    const saveOne = async () => { const f = sec.files[st.sel ?? -1]; if (!f) return; const d = await dataOf(f); if (d) save(f.save || f.name.split('/').pop(), new Blob([d], { type: f.type })); };
    const saveAll = lock(async () => { busy(t('reading')); const out = []; for (const f of sec.files) { const d = await dataOf(f); if (d) out.push([f.name, d]); } show('viewer'); zipSave(`${cfg.name} ${ymd(new Date())}.zip`, out); });
    box.append(el('div', { class: 'dv-top' }, q, el('span', { class: 'sep' }), saveBtn([[t('fileOne'), '', saveOne], [t('fileAll'), '', saveAll, !full()], ...extra(sec)])));
    if (sec.note) box.append(el('p', { class: 'small', style: 'color:var(--muted);margin:0 0 8px' }, sec.note));
    const tbl = el('div', { class: 'dv-list' }); box.append(el('div', { class: 'dv-split' }, tbl, detail));
    q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { st.q = q.value; draw(); }, 200); };
    function draw() {
      const qq = (st.q || '').toLowerCase(); const ul = el('ul'); let n = 0;
      sec.files.forEach((f, i) => { if (qq && !f.name.toLowerCase().includes(qq)) return; if (n++ > 3000) return; ul.append(el('li', { class: st.sel === i ? 'on' : '', onclick: () => { st.sel = i; draw(); preview(); } }, el('b', { title: f.name }, f.name), el('small', {}, [f.size != null ? fmtSize(f.size) : '', f.type || '', f.date ? fmtDate(f.date, false) : '', f.note || ''].filter(Boolean).join(' · ')))); });
      tbl.replaceChildren(ul);
    }
    async function preview() {
      const f = sec.files[st.sel]; if (!f) return; const d = await dataOf(f);
      const parts = [el('h2', { style: 'word-break:break-all' }, f.name.split('/').pop()), el('p', { class: 'small', style: 'color:var(--muted)' }, [f.type, d ? fmtSize(d.length) : '', f.date ? fmtDate(f.date) : ''].filter(Boolean).join(' · ')), el('div', { class: 'row' }, el('button', { class: 'btn primary', onclick: saveOne }, t('fileOne')))];
      if (f.meta) parts.push(el('div', { class: 'dv-meta' }, ...f.meta.flatMap(([k, v]) => [el('span', {}, k), el('b', {}, String(v))])));
      if (d && SHOWABLE.test(f.type || '')) parts.push(el('img', { src: URL.createObjectURL(new Blob([d], { type: f.type })), style: 'max-width:100%;margin-top:10px;border-radius:8px;background:repeating-conic-gradient(#eee 0 25%,#fff 0 50%) 0/16px 16px' }));
      else if (d && /^(text\/|application\/(json|xml|javascript))/.test(f.type || '') && d.length < 2e6) {
        if (/html/.test(f.type) && f.render !== 'text') parts.push(el('iframe', { class: 'dv-frame', sandbox: '', style: 'min-height:60vh;margin-top:10px', srcdoc: frameDoc(td(d)) }));
        else parts.push(el('pre', { class: 'dv-pre' }, td(d.subarray(0, 300000))));
      } else if (f.view) parts.push(f.view(d, ctx));
      else parts.push(el('p', { class: 'small', style: 'color:var(--muted);margin-top:10px' }, t('noPreview')));
      detail.replaceChildren(...parts);
    }
    if (st.sel == null && sec.files.length) st.sel = 0; draw(); preview();
  }

  // ---- map (shapes drawn on their own)
  function renderMap(box, sec, st) {
    const feats = sec.features; const list = el('ul');
    const q = el('input', { class: 'dv-in', type: 'search', placeholder: t('search'), value: st.q || '' }); let timer;
    const pts = feats.flatMap((f) => f.coords); const lons = pts.map((p) => p[0]), lats = pts.map((p) => p[1]);
    const x0 = Math.min(...lons), x1 = Math.max(...lons), y0 = Math.min(...lats), y1 = Math.max(...lats);
    const kx = sec.projected ? 1 : Math.cos(((y0 + y1) / 2) * Math.PI / 180) || 1; const W = 800; const span = Math.max((x1 - x0) * kx, y1 - y0) || 1; const sc = (W - 40) / span; const H = Math.max(260, Math.min(700, (y1 - y0) * sc + 40));
    const X = (p) => 20 + (p[0] - x0) * kx * sc, Y = (p) => H - 20 - (p[1] - y0) * sc;
    const svg = () => {
      const qq = (st.q || '').toLowerCase();
      const s = feats.map((f, i) => {
        const on = st.sel === i, dim = qq && !(f.name || '').toLowerCase().includes(qq); const col = f.color || 'var(--accent)'; const op = dim ? 0.2 : 1;
        if (f.type === 'Point') return `<circle cx="${X(f.coords[0])}" cy="${Y(f.coords[0])}" r="${on ? 7 : 4.5}" fill="${col}" opacity="${op}" stroke="#fff" stroke-width="1.5"><title>${escHtml(f.name || '')}</title></circle>`;
        const d = f.coords.map((p, k) => (k ? 'L' : 'M') + X(p).toFixed(1) + ' ' + Y(p).toFixed(1)).join(' ') + (f.type === 'Polygon' ? ' Z' : '');
        return `<path d="${d}" fill="${f.type === 'Polygon' ? col : 'none'}" fill-opacity="${f.type === 'Polygon' ? 0.18 * op : 0}" stroke="${col}" stroke-opacity="${op}" stroke-width="${on ? 4 : 2}" stroke-linejoin="round"><title>${escHtml(f.name || '')}</title></path>`;
      }).join('');
      const d = el('div'); d.innerHTML = `<svg class="dv-map" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${s}</svg>`; return d.firstChild;
    };
    const mapBox = el('div');
    const take = (arr) => { const n = full() ? arr.length : Math.min(arr.length, free.points); if (n < arr.length) setTimeout(() => toast(t('freeFeat', { n: free.points })), 300); return arr.slice(0, n); };
    const name = safeName(sec.fileName || model.title || cfg.name);
    const gj = () => JSON.stringify({ type: 'FeatureCollection', features: take(feats).map((f) => ({ type: 'Feature', properties: { name: f.name, ...(f.props || {}) }, geometry: f.type === 'Point' ? { type: 'Point', coordinates: f.coords[0] } : f.type === 'Polygon' ? { type: 'Polygon', coordinates: [f.coords] } : { type: 'LineString', coordinates: f.coords } })) }, null, 1);
    const gpx = () => { const fs = take(feats); return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="${cfg.name}" xmlns="http://www.topografix.com/GPX/1/1">\n${fs.filter((f) => f.type === 'Point').map((f) => `<wpt lat="${f.coords[0][1]}" lon="${f.coords[0][0]}"><name>${escHtml(f.name || '')}</name>${f.desc ? `<desc>${escHtml(f.desc)}</desc>` : ''}</wpt>`).join('\n')}\n${fs.filter((f) => f.type !== 'Point').map((f) => `<trk><name>${escHtml(f.name || '')}</name><trkseg>${f.coords.map((p) => `<trkpt lat="${p[1]}" lon="${p[0]}">${p[2] != null ? `<ele>${p[2]}</ele>` : ''}</trkpt>`).join('')}</trkseg></trk>`).join('\n')}\n</gpx>\n`; };
    const kml = () => `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>${escHtml(model.title || cfg.name)}</name>\n${take(feats).map((f) => `<Placemark><name>${escHtml(f.name || '')}</name>${f.desc ? `<description>${escHtml(f.desc)}</description>` : ''}${f.type === 'Point' ? `<Point><coordinates>${f.coords[0].join(',')}</coordinates></Point>` : f.type === 'Polygon' ? `<Polygon><outerBoundaryIs><LinearRing><coordinates>${f.coords.map((p) => p.join(',')).join(' ')}</coordinates></LinearRing></outerBoundaryIs></Polygon>` : `<LineString><coordinates>${f.coords.map((p) => p.join(',')).join(' ')}</coordinates></LineString>`}</Placemark>`).join('\n')}\n</Document></kml>\n`;
    const pcols = [...new Set(feats.flatMap((f) => Object.keys(f.props || {})))].slice(0, 30);
    const csv = () => toCsv([['name', 'type', 'latitude', 'longitude', 'points', 'folder', ...pcols], ...take(feats).map((f) => { const c = f.coords[0]; return [f.name, f.type, c[1], c[0], f.coords.length, f.folder || '', ...pcols.map((k) => f.props?.[k] ?? '')]; })]);
    const exp = sec.exports || ['geojson', 'gpx', 'kml', 'csv'];
    const items = [exp.includes('geojson') && [t('mapGeo'), '', () => save(name + '.geojson', gj(), 'application/geo+json')], exp.includes('gpx') && [t('mapGpx'), '', () => save(name + '.gpx', gpx(), 'application/gpx+xml')], exp.includes('kml') && [t('mapKml'), '', () => save(name + '.kml', kml(), 'application/vnd.google-earth.kml+xml')], exp.includes('csv') && [t('mapCsv'), '', () => save(name + '.csv', csv())], ...extra(sec)];
    box.append(el('div', { class: 'dv-top' }, el('span', { class: 'small', style: 'color:var(--muted)' }, sec.note || t('mapNote')), el('span', { class: 'sep' }), saveBtn(items)));
    const detail = el('div', { class: 'dv-detail' });
    box.append(el('div', { class: 'dv-split' }, el('div', { class: 'dv-list' }, el('div', { class: 'q' }, q), list), el('div', {}, mapBox, detail)));
    q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { st.q = q.value; draw(); }, 200); };
    function draw() {
      const qq = (st.q || '').toLowerCase(); list.replaceChildren();
      feats.forEach((f, i) => { if (qq && !(f.name || '').toLowerCase().includes(qq)) return; list.append(el('li', { class: st.sel === i ? 'on' : '', onclick: () => { st.sel = i; draw(); } }, el('b', {}, f.name || '—'), el('small', {}, [f.folder, f.type === 'Point' ? `${f.coords[0][1].toFixed(5)}, ${f.coords[0][0].toFixed(5)}` : `${f.coords.length} pts`].filter(Boolean).join(' · ')))); });
      mapBox.replaceChildren(svg());
      const f = feats[st.sel];
      detail.replaceChildren(...(f ? [el('h2', {}, f.name || ''), f.desc ? el('div', { class: 'dv-body' }, htmlText(f.desc)) : '', el('div', { class: 'dv-meta' }, ...Object.entries(f.props || {}).filter(([, v]) => v !== '' && v != null).slice(0, 40).flatMap(([k, v]) => [el('span', {}, k), el('b', {}, String(v))]))] : []));
      detail.hidden = !f;
    }
    draw();
  }

  // ---- columns (boards)
  function renderColumns(box, sec, st) {
    const q = el('input', { class: 'dv-in', type: 'search', placeholder: t('search'), value: st.q || '' }); let timer;
    const cols = el('div', { class: 'dv-cols' }); const detail = el('div', { class: 'dv-detail', style: 'margin-top:12px' }); detail.hidden = true;
    box.append(el('div', { class: 'dv-top' }, q, ...(sec.tools || []).map((f) => f(ctx, st, () => draw())), el('span', { class: 'sep' }), saveBtn(extra(sec))), cols, detail);
    q.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { st.q = q.value; draw(); }, 200); };
    function draw() {
      const qq = (st.q || '').toLowerCase();
      cols.replaceChildren(...sec.columns.filter((c) => !c.hidden || st.showHidden).map((c) => el('div', { class: 'dv-col' }, el('h3', {}, `${c.title} (${c.cards.length})`), ...c.cards.filter((cd) => !qq || (cd.title + ' ' + (cd.text || '')).toLowerCase().includes(qq)).map((cd) => el('div', { class: 'cd', onclick: () => { detail.hidden = false; detail.replaceChildren(el('h2', {}, cd.title), cd.meta ? el('div', { class: 'dv-meta' }, ...cd.meta.flatMap(([k, v]) => [el('span', {}, k), el('b', {}, String(v))])) : '', el('div', { class: 'dv-body' }, cd.text || '')); detail.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } }, cd.title, ...(cd.labels || []).map((l) => el('span', { class: 'dv-lab', style: `background:${l.color || '#64748b'}` }, l.name)), cd.sub ? el('small', {}, cd.sub) : null)))));
    }
    draw();
  }

  $('fileBtn').onclick = () => $('fileIn').click();
  if ($('dirBtn')) $('dirBtn').onclick = () => $('dirIn').click();
  for (const i of ['fileIn', 'dirIn']) if ($(i)) $(i).onchange = (e) => { open(filesFromInput(e.target.files)); e.target.value = ''; };
  $('backBtn').onclick = () => { model = null; $('viewer').replaceChildren(); $('docname').textContent = ''; show('start'); };
  const dz = $('drop');
  window.addEventListener('dragover', (e) => { e.preventDefault(); dz && dz.classList.add('over'); });
  window.addEventListener('dragleave', (e) => { if (!e.relatedTarget && dz) dz.classList.remove('over'); });
  window.addEventListener('drop', async (e) => { e.preventDefault(); dz && dz.classList.remove('over'); open(await filesFromDrop(e.dataTransfer)); });
  if ('launchQueue' in window) window.launchQueue.setConsumer(async (p) => { if (p.files?.length) open(await Promise.all(p.files.map(async (h) => ({ file: await h.getFile(), path: h.name })))); });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
  Promise.resolve(pro.init()).catch(() => {}).finally(() => nudge.webNote());
  showMore({ from: cfg.key, lang: LANG, where: () => pro.where() });
  window['__' + cfg.key] = { open, ctx, get model() { return model; }, setTab: (i) => { tab = i; render(); }, render, state };
  show('start');
  return ctx;
}
