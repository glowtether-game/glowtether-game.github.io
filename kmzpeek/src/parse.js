// KML and KMZ (zip with doc.kml and images): Placemarks with Point, LineString, LinearRing/Polygon, MultiGeometry and gx:Track,
// folder names, description, ExtendedData (Data and SchemaData).
import { textOf, bytesOf, parseXml, all, first, kids, text, childText, local, expand, base, sniffType, tally, byCount, htmlText } from '../vendor/util.js';

const pts = (s) => String(s || '').trim().split(/\s+/).map((c) => c.split(',').map(Number)).filter((c) => c.length >= 2 && !isNaN(c[0]) && !isNaN(c[1])).map((c) => [c[0], c[1], c[2]].filter((v) => v !== undefined));
export function readKml(xml, file = '') {
  const doc = parseXml(xml); const out = []; const styles = {};
  for (const s of all(doc, 'Style')) { const c = childText(first(s, 'LineStyle') || {}, 'color') || childText(first(s, 'IconStyle') || {}, 'color') || childText(first(s, 'PolyStyle') || {}, 'color'); if (s.attrs.id && c) styles['#' + s.attrs.id] = '#' + c.slice(6, 8) + c.slice(4, 6) + c.slice(2, 4); }
  for (const sm of all(doc, 'StyleMap')) { const p = kids(sm, 'Pair').find((x) => childText(x, 'key') === 'normal'); if (p && sm.attrs.id) styles['#' + sm.attrs.id] = styles[childText(p, 'styleUrl')]; }
  const walk = (node, folders) => {
    for (const k of kids(node)) {
      const n = local(k.name);
      if (n === 'Folder' || n === 'Document') walk(k, n === 'Folder' ? [...folders, childText(k, 'name')] : folders);
      else if (n === 'Placemark') {
        const props = {}; for (const d of all(k, 'Data')) props[d.attrs.name] = childText(d, 'value'); for (const d of all(k, 'SimpleData')) props[d.attrs.name] = text(d).trim();
        const name = childText(k, 'name') || childText(k, 'address') || '(placemark)'; const desc = htmlText(childText(k, 'description')); const when = childText(first(k, 'TimeStamp') || {}, 'when') || childText(first(k, 'TimeSpan') || {}, 'begin');
        if (when) props.time = when;
        const color = styles[childText(k, 'styleUrl')];
        const geoms = [];
        for (const g of all(k)) { const gn = local(g.name);
          if (gn === 'Point') geoms.push({ type: 'Point', coords: pts(childText(g, 'coordinates')) });
          else if (gn === 'LineString') geoms.push({ type: 'LineString', coords: pts(childText(g, 'coordinates')) });
          else if (gn === 'Polygon') { const ob = first(g, 'outerBoundaryIs'); geoms.push({ type: 'Polygon', coords: pts(childText(first(ob || g, 'LinearRing') || {}, 'coordinates')) }); }
          else if (gn === 'Track') geoms.push({ type: 'LineString', coords: kids(g).filter((c) => local(c.name) === 'coord').map((c) => text(c).trim().split(/\s+/).map(Number)) }); }
        geoms.filter((g) => g.coords.length).forEach((g, i) => out.push({ name: geoms.length > 1 ? `${name} (${i + 1})` : name, type: g.type, coords: g.coords.map((c) => c.slice(0, 2)), alt: g.coords.map((c) => c[2]).filter((v) => v != null), desc, props, folder: folders.filter(Boolean).join(' / '), color, file }));
      } else if (!/^(Style|StyleMap|Schema|name|description|LookAt|Camera)$/.test(n)) walk(k, folders);
    }
  };
  walk(doc, []);
  return out;
}
const R = 6371.0088; const rad = (d) => d * Math.PI / 180;
export function km(c) { let s = 0; for (let i = 1; i < c.length; i++) { const [a, b] = [c[i - 1], c[i]]; const h = Math.sin(rad(b[1] - a[1]) / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(rad(b[0] - a[0]) / 2) ** 2; s += 2 * R * Math.asin(Math.sqrt(h)); } return s; }
export function areaKm2(c) { if (c.length < 3) return 0; const lat0 = rad(c.reduce((a, p) => a + p[1], 0) / c.length); let s = 0; for (let i = 0; i < c.length; i++) { const [x1, y1] = c[i], [x2, y2] = c[(i + 1) % c.length]; s += rad(x1) * Math.cos(lat0) * rad(y2) - rad(x2) * Math.cos(lat0) * rad(y1); } return Math.abs(s / 2) * R * R; }
export async function parse(list) {
  const files = await expand(list, (p) => /\.(kml|kmz)$/i.test(p));
  const feats = []; const images = [];
  for (const { path, file } of files) {
    if (/\.kmz$/i.test(path)) { const inner = await expand([{ path: path.replace(/\.kmz$/i, '.zip'), file }], () => true); for (const x of inner) { if (/\.kml$/i.test(x.path)) feats.push(...readKml(await textOf(x.file), base(path))); else { const d = await bytesOf(x.file); images.push({ name: x.path.split('/').slice(1).join('/'), size: d.length, data: d, type: sniffType(d) }); } } }
    else feats.push(...readKml(await textOf(file), base(path)));
  }
  if (!feats.length) return null;
  for (const f of feats) { if (f.type === 'LineString') f.props = { ...f.props, km: Math.round(km(f.coords) * 100) / 100 }; if (f.type === 'Polygon') f.props = { ...f.props, km2: Math.round(areaKm2(f.coords) * 1000) / 1000 }; }
  return { feats, images, kinds: byCount(tally(feats, (f) => f.type)), folders: byCount(tally(feats, (f) => f.folder || '—')), totalKm: Math.round(feats.filter((f) => f.type === 'LineString').reduce((a, f) => a + f.props.km, 0) * 10) / 10 };
}
