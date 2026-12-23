import { startApp } from './vendor/engine.js';
import { parse } from './src/parse.js';
const T = {
  en: { drop: 'Drop a shapefile here (.shp with its .dbf, .prj and .cpg, or a .zip)', sub: 'Open ESRI shapefiles without GIS software: see the shapes and every attribute, and convert them to GeoJSON, KML, GPX or Excel.', hint: 'Choose all files of the shapefile together (same name, different endings), or the zip they came in.', tag: 'Shapes are drawn without a map service. Coordinates are not re-projected.', map: 'Map', attrs: 'Attributes', layers: 'Layers', recs: 'Records', shape: 'Shape type', crs: 'Coordinate system', projected: 'Projected (shown flat; GeoJSON and CSV only)', geo: 'Longitude / latitude', bbox: 'Extent', enc: 'Text code page', missing: 'Missing files', none: 'none', projNote: 'These coordinates are in a projected system, so they are drawn flat. GPX and KML need longitude and latitude and are not offered.',
    freeNote: 'Free version: see every shape and attribute, convert up to 25 shapes and save up to 100 rows. The full version converts every shape.', proTitle: 'Shapepeek full version', proBody: 'Convert every shape to GeoJSON, KML, GPX or CSV and save every attribute as CSV or Excel.' },
  ja: { drop: 'シェープファイルをここにドラッグ（.shp と .dbf・.prj・.cpg、または .zip）', sub: 'GIS のソフトがなくても ESRI のシェープファイルを開き、形とすべての属性を見て、GeoJSON・KML・GPX・Excel に変換できます。', hint: 'シェープファイルのファイル（同じ名前で拡張子が違うもの）をまとめて選ぶか、入っていた zip を選びます。', tag: '形は地図のサービスを使わずに描きます。座標の変換（投影の変更）はしません。', map: '地図', attrs: '属性', layers: 'レイヤー', recs: 'レコード', shape: '形の種類', crs: '座標系', projected: '投影座標系（平面で表示。GeoJSON と CSV のみ）', geo: '経度・緯度', bbox: '範囲', enc: '文字コード', missing: '足りないファイル', none: 'なし', projNote: 'この座標は投影座標系なので平面で描いています。GPX と KML は経度・緯度が必要なため出せません。',
    freeNote: '無料版では、すべての形と属性を見て、形を 25 個まで変換し、表を 100 行まで保存できます。完全版ではすべての形を変換できます。', proTitle: 'Shapepeek 完全版', proBody: 'すべての形を GeoJSON・KML・GPX・CSV に変換し、すべての属性を CSV や Excel で保存できます。' },
};
startApp({ key: 'shapepeek', name: 'Shapepeek', version: '1.0.0', storeId: '9N06B53SVWRR', live: false, T,
  async parse(list, { t }) {
    const ls = await parse(list); if (!ls) return null;
    const sections = [];
    for (const l of ls) {
      const pre = ls.length > 1 ? l.name + ' · ' : '';
      if (l.feats.length) sections.push({ kind: 'map', title: pre + t('map'), features: l.feats, projected: l.projected, exports: l.projected ? ['geojson', 'csv'] : undefined, note: l.projected ? t('projNote') : undefined, fileName: l.name });
      if (l.rows.length) sections.push({ kind: 'table', title: pre + t('attrs'), cols: [{ k: '#', label: '#', num: true }, ...l.fields.map((f) => ({ k: f.name, label: f.name, num: 'NFIBYO'.includes(f.type) }))], rows: l.rows, fileName: l.name });
    }
    sections.push({ kind: 'overview', title: t('overview'), tiles: ls.flatMap((l) => [[l.name, `${l.records} ${t('recs').toLowerCase()}`], [t('shape'), l.shapeType], [t('crs'), l.prjName || (l.projected ? t('projected') : t('geo'))], [t('enc'), l.encoding || '—'], [t('missing'), l.missing.join(', ') || t('none')]]), notes: ls.map((l) => `${l.name} · ${t('bbox')}: ${l.bbox.map((v) => Math.round(v * 1e5) / 1e5).join(', ')}`) });
    return { title: ls.map((l) => l.name).join(', '), sections };
  } });
