// ESRI shapefiles: .shp geometry (points, lines, polygons, multipoints, with Z and M) + .dbf attributes (+ .prj, .cpg).
// Coordinates are shown as stored; when .prj is a projected system, the shapes are drawn flat and only GeoJSON/CSV are offered.
import { bytesOf, textOf, expand, base, tally, byCount } from '../vendor/util.js';
import { readDbf, cpg } from './dbf.js';

export const SHAPES = { 0: 'Null', 1: 'Point', 3: 'PolyLine', 5: 'Polygon', 8: 'MultiPoint', 11: 'PointZ', 13: 'PolyLineZ', 15: 'PolygonZ', 18: 'MultiPointZ', 21: 'PointM', 23: 'PolyLineM', 25: 'PolygonM', 28: 'MultiPointM', 31: 'MultiPatch' };
export function readShp(b) {
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength); if (dv.getInt32(0, false) !== 9994) return null;
  const type = dv.getInt32(32, true); const bbox = [dv.getFloat64(36, true), dv.getFloat64(44, true), dv.getFloat64(52, true), dv.getFloat64(60, true)];
  const recs = []; let p = 100;
  while (p + 8 <= b.length) {
    const len = dv.getInt32(p + 4, false) * 2; const q = p + 8; if (len < 4 || q + len > b.length) { recs.broken = (recs.broken || 0) + 1; break; } const st = dv.getInt32(q, true); const base2 = st % 10; let g = null;
    try {
    if (st === 0) g = null;
    else if (base2 === 1) g = { type: 'Point', parts: [[[dv.getFloat64(q + 4, true), dv.getFloat64(q + 12, true)]]] };
    else if (base2 === 8) { const n = dv.getInt32(q + 36, true); const pts = []; for (let i = 0; i < n; i++) pts.push([dv.getFloat64(q + 40 + i * 16, true), dv.getFloat64(q + 48 + i * 16, true)]); g = { type: 'MultiPoint', parts: pts.map((x) => [x]) }; }
    else if (base2 === 3 || base2 === 5) { const np = dv.getInt32(q + 36, true), n = dv.getInt32(q + 40, true); const idx = []; for (let i = 0; i < np; i++) idx.push(dv.getInt32(q + 44 + i * 4, true)); const at = q + 44 + np * 4; const pts = []; for (let i = 0; i < n; i++) pts.push([dv.getFloat64(at + i * 16, true), dv.getFloat64(at + 8 + i * 16, true)]); g = { type: base2 === 5 ? 'Polygon' : 'LineString', parts: idx.map((s, i) => pts.slice(s, i + 1 < idx.length ? idx[i + 1] : n)) }; }
    } catch (e) { g = null; recs.broken = (recs.broken || 0) + 1; }
    recs.push(g); p = q + len;
  }
  return { type: SHAPES[type] || String(type), bbox, recs, broken: recs.broken || 0 };
}
/** projected when the .prj says PROJCS, or the numbers cannot be degrees */
export const isProjected = (prj, bbox) => (prj ? /^\s*PROJCS/i.test(prj) : bbox.some((v, i) => Math.abs(v) > (i % 2 ? 90 : 180)));
export const prjName = (prj) => (String(prj || '').match(/^\s*\w+\["([^"]+)"/) || [, ''])[1];
const ring = (r) => { let s = 0; for (let i = 0; i < r.length; i++) { const [x1, y1] = r[i], [x2, y2] = r[(i + 1) % r.length]; s += x1 * y2 - x2 * y1; } return s / 2; };
export async function parse(list) {
  const files = await expand(list, (p) => /\.(shp|dbf|prj|cpg)$/i.test(p));
  const sets = {}; const stem = (p) => p.replace(/\.[^.]+$/, '');
  for (const x of files) { const s = sets[stem(x.path).toLowerCase()] ||= { name: base(stem(x.path)) }; s[x.path.split('.').pop().toLowerCase()] = x.file; }
  const layers = [];
  for (const s of Object.values(sets)) {
    if (!s.shp) continue; const shp = readShp(await bytesOf(s.shp)); if (!shp) continue;
    const prj = s.prj ? await textOf(s.prj) : ''; const enc = s.cpg ? cpg(await textOf(s.cpg)) : null;
    const dbf = s.dbf ? readDbf(await bytesOf(s.dbf), { encoding: enc, keepDeleted: true }) : null;
    const attrs = dbf ? dbf.rows : [];
    const feats = []; shp.recs.forEach((g, i) => { if (!g) return; const props = { ...(attrs[i] || {}) }; delete props._deleted; const nm = String(props.NAME ?? props.name ?? props.Name ?? props.NAME_EN ?? props.TITLE ?? Object.values(props).find((v) => typeof v === 'string' && v) ?? `#${i + 1}`);
      if (g.type === 'Polygon') { const outer = g.parts.filter((r) => ring(r) < 0); (outer.length ? outer : g.parts.slice(0, 1)).forEach((r, k) => feats.push({ name: outer.length > 1 ? `${nm} (${k + 1})` : nm, type: 'Polygon', coords: r, props, n: i + 1, holes: g.parts.length - outer.length })); }
      else if (g.type === 'LineString') g.parts.forEach((r, k) => feats.push({ name: g.parts.length > 1 ? `${nm} (${k + 1})` : nm, type: 'LineString', coords: r, props, n: i + 1 }));
      else g.parts.forEach((r, k) => feats.push({ name: g.parts.length > 1 ? `${nm} (${k + 1})` : nm, type: 'Point', coords: r, props, n: i + 1 })); });
    layers.push({ name: s.name, shapeType: shp.type, bbox: shp.bbox, prj, prjName: prjName(prj), projected: isProjected(prj, shp.bbox), records: shp.recs.length, empty: shp.recs.filter((g) => !g).length, feats, fields: dbf ? dbf.fields : [], rows: attrs.map((r, i) => ({ '#': i + 1, ...r })), encoding: dbf?.encoding || '', missing: ['dbf', 'prj'].filter((k) => !s[k]), broken: shp.broken });
  }
  return layers.length ? layers : null;
}
