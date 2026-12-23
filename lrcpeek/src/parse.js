// Adobe Lightroom Classic catalog (.lrcat, SQLite): photos with their folders and file names, capture time, rating, flag, colour label,
// camera, lens and exposure, keywords, collections and GPS. Read-only: the catalog is never changed. (.lrcat-data and previews are not needed.)
import { bytesOf, expand, tally, byCount, byKey } from '../vendor/util.js';

/** Lightroom stores aperture and shutter speed as APEX values */
export const fNumber = (av) => (av == null || av === '' ? '' : Math.round(2 ** (Number(av) / 2) * 10) / 10);
export const shutter = (tv) => { if (tv == null || tv === '') return ''; const s = 2 ** -Number(tv); return s >= 1 ? `${Math.round(s * 10) / 10}s` : `1/${Math.round(1 / s)}`; };
export function readCatalog(SQL, bytes) {
  const db = new SQL.Database(bytes);
  try {
    const q = (s) => { try { const r = db.exec(s); return r[0] ? r[0].values.map((v) => Object.fromEntries(r[0].columns.map((c, i) => [c, v[i]]))) : []; } catch (e) { return []; } };
    const tables = new Set(q("select name from sqlite_master where type='table'").map((r) => r.name)); if (!tables.has('Adobe_images')) return null;
    const imgs = q(`select i.id_local id, i.captureTime cap, i.rating, i.pick, i.colorLabels label, i.fileFormat fmt, i.fileWidth w, i.fileHeight h,
      f.baseName name, f.extension ext, fo.pathFromRoot dir, r.absolutePath root,
      e.focalLength focal, e.aperture av, e.shutterSpeed tv, e.isoSpeedRating iso, e.gpsLatitude lat, e.gpsLongitude lon, cm.value camera, ln.value lens
      from Adobe_images i left join AgLibraryFile f on f.id_local = i.rootFile left join AgLibraryFolder fo on fo.id_local = f.folder left join AgLibraryRootFolder r on r.id_local = fo.rootFolder
      left join AgHarvestedExifMetadata e on e.image = i.id_local left join AgInternedExifCameraModel cm on cm.id_local = e.cameraModelRef left join AgInternedExifLens ln on ln.id_local = e.lensRef`);
    const kw = {}; for (const r of q('select ki.image, k.name from AgLibraryKeywordImage ki join AgLibraryKeyword k on k.id_local = ki.tag')) (kw[r.image] ||= []).push(r.name);
    const coll = {}; const collections = q("select id_local id, name, creationId kind from AgLibraryCollection where name is not null");
    const cname = Object.fromEntries(collections.map((c) => [c.id, c.name]));
    for (const r of q('select collection, image from AgLibraryCollectionImage')) if (cname[r.collection]) (coll[r.image] ||= []).push(cname[r.collection]);
    const photos = imgs.map((r) => ({ id: r.id, file: `${r.name || ''}.${r.ext || ''}`, folder: `${r.root || ''}${r.dir || ''}`.replace(/\/$/, ''), path: `${r.root || ''}${r.dir || ''}${r.name || ''}.${r.ext || ''}`, date: r.cap ? new Date(String(r.cap).replace(/^(\d{4}-\d\d-\d\d)T?/, '$1T')) : null, rating: Number(r.rating) || 0, flag: r.pick > 0 ? 'pick' : r.pick < 0 ? 'reject' : '', label: r.label || '', format: r.fmt || '', size: r.w && r.h ? `${r.w}×${r.h}` : '', camera: r.camera || '', lens: r.lens || '', focal: r.focal ? Math.round(r.focal) : '', f: fNumber(r.av), shutter: shutter(r.tv), iso: r.iso ? Math.round(r.iso) : '', lat: r.lat != null && r.lat !== '' ? +r.lat : null, lon: r.lon != null && r.lon !== '' ? +r.lon : null, keywords: kw[r.id] || [], collections: coll[r.id] || [] }));
    return { photos, collections: collections.filter((c) => !/group/.test(c.kind || '')).map((c) => c.name) };
  } finally { db.close(); }
}
export async function parse(list, { sql }) {
  const files = await expand(list, (p) => /\.lrcat$/i.test(p));
  for (const { file } of files) {
    const b = await bytesOf(file); if (String.fromCharCode(...b.subarray(0, 15)) !== 'SQLite format 3') continue;
    const r = readCatalog(await sql(), b); if (!r) continue;
    const P = r.photos; const d = (k) => byCount(tally(P.filter((p) => p[k] !== '' && p[k] != null), (p) => String(p[k]))).slice(0, 15);
    return { ...r, perYear: byKey(tally(P.filter((p) => p.date && !isNaN(p.date)), (p) => String(p.date.getFullYear()))), cameras: d('camera'), lenses: d('lens'), focals: byCount(tally(P.filter((p) => p.focal), (p) => p.focal + ' mm')).slice(0, 15), ratings: [0, 1, 2, 3, 4, 5].map((n) => ['★'.repeat(n) || '—', P.filter((p) => p.rating === n).length]), formats: d('format'), keywords: byCount(tally(P.flatMap((p) => p.keywords), (k) => k)).slice(0, 25), inColl: byCount(tally(P.flatMap((p) => p.collections), (k) => k)), folders: byCount(tally(P, (p) => p.folder)).slice(0, 25), gps: P.filter((p) => p.lat != null && p.lon != null) };
  }
  return null;
}
