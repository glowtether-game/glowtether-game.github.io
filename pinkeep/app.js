import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
const T = {
  en: { drop: 'Drop your Google Takeout “Maps (your places)” or “Saved” here (zip or folder)', sub: 'See your Google Maps starred places and saved lists from Google Takeout, by list and country, and move them to GPX, KML for Google Earth, GeoJSON or Excel.', hint: 'takeout.google.com › choose “Maps (your places)” and “Saved” › Export.', tag: 'Places in saved lists only have coordinates when the Google Maps link includes them.', places: 'Places', mapped: 'With coordinates', lists: 'Lists', countries: 'Countries', all: 'All places', name: 'Name', list: 'List', address: 'Address', note: 'Note', url: 'Link', lat: 'Latitude', lon: 'Longitude', date: 'Saved', map: 'Map',
    freeNote: 'Free version: see every place and list, save up to 25 places to GPX, KML or GeoJSON and up to 100 rows of a table. The full version saves all of them.', proTitle: 'Pinkeep full version', proBody: 'Save every saved place to GPX, KML for Google Earth, GeoJSON, CSV or Excel – for another map app or a GPS.' },
  ja: { drop: 'Google Takeout の「マップ（マイプレイス）」か「保存済み」をここにドラッグ（zip かフォルダー）', sub: 'Google マップのスター付きの場所と保存したリストを Google Takeout からリスト・国ごとに見て、GPX・Google Earth 用 KML・GeoJSON・Excel へ移せます。', hint: 'takeout.google.com ›「マップ（マイプレイス）」と「保存済み」を選ぶ › エクスポート。', tag: '保存したリストの場所は、Google マップのリンクに座標が入っているときだけ地図に出ます。', places: '場所', mapped: '座標あり', lists: 'リスト', countries: '国', all: 'すべての場所', name: '名前', list: 'リスト', address: '住所', note: 'メモ', url: 'リンク', lat: '緯度', lon: '経度', date: '保存日', map: '地図',
    freeNote: '無料版では、すべての場所とリストを見て、GPX・KML・GeoJSON は 25 か所まで、表は 100 行まで保存できます。完全版ではすべて保存できます。', proTitle: 'Pinkeep 完全版', proBody: '保存したすべての場所を、ほかの地図アプリや GPS 用に GPX・Google Earth 用 KML・GeoJSON・CSV・Excel で保存できます。' },
};
startApp({ key: 'pinkeep', name: 'Pinkeep', version: '1.0.0', storeId: '9N0893JFRS97', live: false, T,
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null;
    return { title: `${d.places.length} ${t('places').toLowerCase()}`, sections: [
      d.mapped.length && { kind: 'map', title: t('map'), features: d.mapped.map((p) => ({ name: p.name, type: 'Point', coords: [[p.lon, p.lat]], folder: p.list, desc: [p.address, p.note].filter(Boolean).join('\n'), props: { list: p.list, address: p.address, note: p.note, url: p.url } })) },
      { kind: 'table', title: t('all'), cols: [{ k: 'name', label: t('name') }, { k: 'list', label: t('list') }, { k: 'address', label: t('address'), wrap: true }, { k: 'note', label: t('note'), wrap: true }, { k: 'lat', label: t('lat'), num: true, fmt: (v) => (v == null ? '' : v.toFixed(6)) }, { k: 'lon', label: t('lon'), num: true, fmt: (v) => (v == null ? '' : v.toFixed(6)) }, { k: 'date', label: t('date'), time: false }, { k: 'url', label: t('url') }], rows: d.places },
      { kind: 'overview', title: t('overview'), tiles: [[t('places'), d.places.length], [t('mapped'), d.mapped.length], [t('lists'), d.lists.length], [t('countries'), d.countries.length]], lists: [{ title: t('lists'), rows: d.lists }, { title: t('countries'), rows: d.countries }] },
    ].filter(Boolean) };
  } });
