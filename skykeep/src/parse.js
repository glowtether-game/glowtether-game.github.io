// Bluesky "Export my data": repo.car (CAR v1 with DAG-CBOR records). Pictures are separate blobs and are not in the file,
// so they are listed by their content id. Records: app.bsky.feed.post / like / repost, app.bsky.graph.follow / block, app.bsky.actor.profile.
import { bytesOf, expand, cbor, varint, cidString, tally, byCount, byKey, parseDate } from '../vendor/util.js';

/** read every block of a CAR v1 file -> [{cid, value}] (only DAG-CBOR blocks are decoded) */
export function readCar(b) {
  let [hl, p] = varint(b, 0); const header = cbor(b.subarray(p, p + hl)).value; p += hl;
  if (!header || header.version !== 1) throw Object.assign(new Error('car'), { userMessage: 'This is not a Bluesky repository file (repo.car).' });
  const blocks = [];
  while (p < b.length) {
    const [len, q] = varint(b, p); const end = q + len; let c = q;
    let codec = 0;
    if (b[c] === 0x12 && b[c + 1] === 0x20) { c += 34; codec = 0x70; } else { const [, c1] = varint(b, c); const [cd, c2] = varint(b, c1); const [, c3] = varint(b, c2); const [hlen, c4] = varint(b, c3); codec = cd; c = c4 + hlen; }
    const cid = cidString(b.subarray(q, c));
    if (codec === 0x71) { try { blocks.push({ cid, value: cbor(b.subarray(c, end)).value }); } catch (e) {} }
    p = end;
  }
  return { roots: (header.roots || []).map((r) => r.$link), blocks };
}
const facetsText = (r) => { const links = []; for (const f of r.facets || []) for (const x of f.features || []) { if (x.uri) links.push(x.uri); if (x.tag) links.push('#' + x.tag); } return links; };
export function records(blocks) {
  const out = { posts: [], likes: [], reposts: [], follows: [], blocks: [], profile: null };
  for (const { cid, value: v } of blocks) {
    if (!v || typeof v !== 'object' || !v.$type) continue;
    const time = parseDate(v.createdAt);
    switch (v.$type) {
      case 'app.bsky.feed.post': {
        const imgs = [...(v.embed?.images || []), ...(v.embed?.media?.images || [])].map((i) => ({ alt: i.alt || '', ref: i.image?.ref?.$link || i.image?.cid || '', type: i.image?.mimeType || '' }));
        const quote = v.embed?.record?.uri || v.embed?.record?.record?.uri || ''; const ext = v.embed?.external?.uri || '';
        out.posts.push({ cid, time, text: v.text || '', reply: !!v.reply, replyTo: v.reply?.parent?.uri || '', langs: (v.langs || []).join(','), images: imgs, quote, link: ext, tags: [...(v.tags || []), ...facetsText(v).filter((x) => x.startsWith('#')).map((x) => x.slice(1))].map((x) => x.toLowerCase()), links: facetsText(v).filter((x) => !x.startsWith('#')) });
        break; }
      case 'app.bsky.feed.like': out.likes.push({ time, uri: v.subject?.uri || '' }); break;
      case 'app.bsky.feed.repost': out.reposts.push({ time, uri: v.subject?.uri || '' }); break;
      case 'app.bsky.graph.follow': out.follows.push({ time, did: v.subject || '' }); break;
      case 'app.bsky.graph.block': out.blocks.push({ time, did: v.subject || '' }); break;
      case 'app.bsky.actor.profile': out.profile = { name: v.displayName || '', bio: v.description || '' }; break;
    }
  }
  for (const k of ['posts', 'likes', 'reposts', 'follows', 'blocks']) out[k].sort((a, b) => (b.time || 0) - (a.time || 0));
  return out;
}
export async function parse(list) {
  const files = await expand(list, (p) => /\.car$/i.test(p));
  if (!files.length) return null;
  const r = records(readCar(await bytesOf(files[0].file)).blocks);
  if (!r.posts.length && !r.likes.length && !r.follows.length) return null;
  return { ...r, replies: r.posts.filter((p) => p.reply).length, perMonth: byKey(tally([...r.posts].filter((p) => p.time), (p) => p.time.toISOString().slice(0, 7))), tags: byCount(tally(r.posts.flatMap((p) => p.tags), (x) => '#' + x)).slice(0, 20), langs: byCount(tally(r.posts, (p) => p.langs || '—')), withImages: r.posts.filter((p) => p.images.length).length };
}
