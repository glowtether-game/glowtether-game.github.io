import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
const T = {
  en: { drop: 'Drop KML or KMZ files here', sub: 'Open KML and KMZ files from Google Earth, Google My Maps and GPS apps: see every placemark, line and area with its details, and convert them to GPX, GeoJSON or Excel.', hint: 'My Maps: ⋮ › Export to KML/KMZ. Google Earth: right-click a folder › Save place as.', tag: 'Lengths and areas are worked out on this PC. Pictures inside a KMZ are listed.', feats: 'Placemarks', map: 'Map', all: 'All placemarks', files: 'Pictures in KMZ', kinds: 'Kinds', folders: 'Folders', totalKm: 'Length of lines (km)', name: 'Name', type: 'Kind', folder: 'Folder', lat: 'Latitude', lon: 'Longitude', pts: 'Points', len: 'Length (km)', area: 'Area (km²)', desc: 'Description',
    freeNote: 'Free version: see everything, convert up to 25 placemarks and save up to 100 rows of a table. The full version converts every placemark.', proTitle: 'Kmzpeek full version', proBody: 'Convert every placemark, line and area to GPX, GeoJSON, KML or CSV, and save the whole table for Excel and every picture from a KMZ.' },
  ja: { drop: 'KML・KMZ のファイルをここにドラッグ', sub: 'Google Earth・Google マイマップ・GPS アプリの KML と KMZ を開き、すべての地点・線・範囲を詳細つきで見て、GPX・GeoJSON・Excel に変換できます。', hint: 'マイマップ：⋮ › KML/KMZ にエクスポート。Google Earth：フォルダーを右クリック › 名前を付けて場所を保存。', tag: '長さと面積はこの PC の中で計算します。KMZ の中の画像も一覧にします。', feats: '地点', map: '地図', all: 'すべての地点', files: 'KMZ の中の画像', kinds: '種類', folders: 'フォルダー', totalKm: '線の長さ（km）', name: '名前', type: '種類', folder: 'フォルダー', lat: '緯度', lon: '経度', pts: '点の数', len: '長さ（km）', area: '面積（km²）', desc: '説明',
    freeNote: '無料版では、すべてを見て、地点を 25 か所まで変換し、表を 100 行まで保存できます。完全版ではすべての地点を変換できます。', proTitle: 'Kmzpeek 完全版', proBody: 'すべての地点・線・範囲を GPX・GeoJSON・KML・CSV に変換し、表全体を Excel 用に、KMZ の中の画像もすべて保存できます。' },
};
startApp({ key: 'kmzpeek', name: 'Kmzpeek', version: '1.0.0', storeId: '9NWN8FK1N7NW', live: false, T,
  async parse(list, { t }) {
    const d = await parse(list); if (!d) return null;
    const rows = d.feats.map((f) => ({ name: f.name, type: f.type, folder: f.folder, lat: f.coords[0][1], lon: f.coords[0][0], pts: f.coords.length, len: f.props.km ?? '', area: f.props.km2 ?? '', desc: f.desc }));
    return { title: `${d.feats.length} ${t('feats').toLowerCase()}`, sections: [
      { kind: 'map', title: t('map'), features: d.feats, fileName: d.feats[0].file.replace(/\.km[lz]$/i, '') },
      { kind: 'table', title: t('all'), cols: [{ k: 'name', label: t('name') }, { k: 'type', label: t('type') }, { k: 'folder', label: t('folder') }, { k: 'lat', label: t('lat'), num: true, fmt: (v) => v.toFixed(6) }, { k: 'lon', label: t('lon'), num: true, fmt: (v) => v.toFixed(6) }, { k: 'pts', label: t('pts'), num: true }, { k: 'len', label: t('len'), num: true }, { k: 'area', label: t('area'), num: true }, { k: 'desc', label: t('desc'), wrap: true }], rows },
      { kind: 'overview', title: t('overview'), tiles: [[t('feats'), d.feats.length], [t('totalKm'), d.totalKm], [t('files'), d.images.length]], lists: [{ title: t('kinds'), rows: d.kinds }, { title: t('folders'), rows: d.folders }] },
      d.images.length && { kind: 'files', title: t('files'), files: d.images },
    ].filter(Boolean) };
  } });
