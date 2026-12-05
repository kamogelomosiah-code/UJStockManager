import { BOOKS, type Book } from '../data/books.ts';

export interface Reference {
  book: string;
  chapter: number;
  verse?: number;
}

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/([a-z])\./g, '$1')
    .replace(/\s+/g, ' ')
    .trim();

/** Books whose name, abbreviation or alias starts with what was typed. Best matches first. */
export function matchBooks(query: string): Book[] {
  const q = norm(query);
  if (!q) return BOOKS;
  const compact = q.replace(/ /g, '');
  const scored: [Book, number][] = [];
  for (const bk of BOOKS) {
    const names = [bk.name, bk.abbr, bk.code, ...bk.aliases].map(norm);
    let score = 0;
    for (const n of names) {
      if (n === q || n.replace(/ /g, '') === compact) score = Math.max(score, 3);
      else if (n.startsWith(q) || n.replace(/ /g, '').startsWith(compact)) score = Math.max(score, 2);
    }
    if (score) scored.push([bk, score]);
  }
  return scored.sort((a, b) => b[1] - a[1]).map(([bk]) => bk);
}

/** Read "John 3:16", "jn 3 16", "1 cor 13", "Ps 23" or "rev". Returns null if no book matches. */
export function parseReference(input: string): Reference | null {
  const m = norm(input).match(/^(.*?)(?:\s*(\d+)(?:\s*[:. ]\s*(\d+))?)?$/);
  if (!m) return null;
  let [, name, ch, vs] = m;
  // "1 john" alone: the digit belongs to the name, not a chapter.
  if (!name && ch) return null;
  const book = matchBooks(name)[0];
  if (!book || !name.trim()) return null;
  return { book: book.code, chapter: ch ? Number(ch) : 1, verse: vs ? Number(vs) : undefined };
}
