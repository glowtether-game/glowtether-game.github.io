// Goodreads "Export Library" CSV and The StoryGraph export CSV -> books, reading stats, reviews; and a Goodreads-import CSV.
import { textOf, csvObjects, pick, parseDate, ymd, tally, byKey, byCount, toCsv } from '../vendor/util.js';

const clean = (s) => String(s || '').replace(/^="?|"$/g, '').trim();
export function readBooks(text) {
  const { head, rows } = csvObjects(text, ['Title']);
  const sg = head.some((h) => /^read status$/i.test(h));
  return rows.filter((r) => pick(r, 'Title')).map((r) => {
    const status = (sg ? pick(r, 'Read Status') : pick(r, 'Exclusive Shelf')).toLowerCase().replace(/\s+/g, '-');
    const dr = sg ? pick(r, 'Last Date Read') : pick(r, 'Date Read');
    return {
      title: pick(r, 'Title'), author: sg ? pick(r, 'Authors').split(',')[0].trim() : pick(r, 'Author'), isbn: clean(pick(r, 'ISBN13', 'ISBN/UID', 'ISBN')),
      rating: parseFloat(pick(r, 'My Rating', 'Star Rating')) || 0, avg: parseFloat(pick(r, 'Average Rating')) || null,
      pages: parseInt(pick(r, 'Number of Pages'), 10) || 0, year: parseInt(pick(r, 'Original Publication Year', 'Year Published'), 10) || null,
      status: status === 'currently-reading' ? 'reading' : status === 'to-read' ? 'to-read' : status === 'did-not-finish' ? 'dnf' : status === 'read' ? 'read' : status || 'read',
      read: parseDate(dr), added: parseDate(pick(r, 'Date Added')), shelves: (sg ? pick(r, 'Tags') : pick(r, 'Bookshelves')).split(/,\s*/).filter(Boolean),
      review: pick(r, 'My Review', 'Review').replace(/<br\s*\/?>/gi, '\n'), format: pick(r, 'Binding', 'Format'), source: sg ? 'StoryGraph' : 'Goodreads',
    };
  });
}
/** Goodreads import format (also accepted by StoryGraph and Libib): Title, Author, ISBN13, My Rating, Date Read, Exclusive Shelf, My Review */
export function goodreadsCsv(books) {
  const shelf = { read: 'read', reading: 'currently-reading', 'to-read': 'to-read', dnf: 'read' };
  return toCsv([['Title', 'Author', 'ISBN13', 'My Rating', 'Date Read', 'Date Added', 'Exclusive Shelf', 'Bookshelves', 'My Review'], ...books.map((b) => [b.title, b.author, b.isbn, Math.round(b.rating) || '', b.read ? ymd(b.read).replace(/-/g, '/') : '', b.added ? ymd(b.added).replace(/-/g, '/') : '', shelf[b.status] || 'read', b.shelves.join(', '), b.review])]);
}
export async function parse(list) {
  const books = []; for (const { file, path } of list) if (/\.csv$/i.test(path)) books.push(...readBooks(await textOf(file)));
  if (!books.length) return null;
  const read = books.filter((b) => b.status === 'read');
  const yr = (b) => (b.read ? String(b.read.getFullYear()) : null);
  return { books, read, perYear: byKey(tally(read, yr)), pagesYear: byKey(tally(read, yr, (b) => b.pages)), authors: byCount(tally(read, (b) => b.author)).slice(0, 15),
    ratings: [1, 2, 3, 4, 5].map((n) => [n + '★', read.filter((b) => Math.round(b.rating) === n).length]) };
}
