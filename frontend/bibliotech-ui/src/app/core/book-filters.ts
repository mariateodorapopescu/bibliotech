import { Book, BookFilters } from './models';

export function noFilters(): BookFilters {
  return { available: false, pdf: false, yearFrom: null, yearTo: null, sort: 'title' };
}

/** Cate grupuri de filtre sunt active (anii numara ca unul). */
export function activeFilters(f: BookFilters): number {
  return (f.available ? 1 : 0) + (f.pdf ? 1 : 0) + (f.yearFrom !== null || f.yearTo !== null ? 1 : 0) + (f.sort !== 'title' ? 1 : 0);
}

/**
 * Aceleasi filtre ca pe server, aplicate pe o lista deja incarcata (recomandate). Cartile fara an
 * nu trec de un interval de ani, ca in interogarea de pe server. Daca „de la” depaseste „pana la”, intervalul se inverseaza.
 */
export function filterBooks(books: Book[], f: BookFilters): Book[] {
  let from = f.yearFrom, to = f.yearTo;
  if (from !== null && to !== null && from > to) { [from, to] = [to, from]; }
  const out = books.filter(b =>
    (!f.available || b.availableCopies > 0) &&
    (!f.pdf || b.hasPdf) &&
    (from === null || (b.publicationYear !== null && b.publicationYear >= from)) &&
    (to === null || (b.publicationYear !== null && b.publicationYear <= to)));
  const byTitle = (a: Book, b: Book) => a.title.localeCompare(b.title, 'ro');
  const year = (b: Book, nil: number) => b.publicationYear ?? nil;
  switch (f.sort) {
    case 'title_desc': return out.sort((a, b) => byTitle(b, a));
    case 'newest': return out.sort((a, b) => year(b, -Infinity) - year(a, -Infinity) || byTitle(a, b));
    case 'oldest': return out.sort((a, b) => year(a, Infinity) - year(b, Infinity) || byTitle(a, b));
    case 'available': return out.sort((a, b) => b.availableCopies - a.availableCopies || byTitle(a, b));
    default: return out.sort(byTitle);
  }
}
