import { useEffect, useState } from 'react';

// The data layer. Every read of Bible text goes through here, so a later feature
// (AI explanations, search, notes) can ask for a passage without knowing where it is stored.

/** Chapters of one book: chapters[c][v] is the text of chapter c+1, verse v+1. "" means the verse is not in this translation. */
export type BookText = string[][];

export interface Passage {
  translation: string;
  book: string;
  chapter: number;
  /** Verse numbers and their text, in order. Missing verses are left out. */
  verses: { verse: number; text: string }[];
}

const bookCache = new Map<string, Promise<BookText>>();
const countCache = new Map<string, Promise<Record<string, number>>>();

function url(path: string): string {
  return `${import.meta.env.BASE_URL}bibles/${path}`;
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(url(path));
  if (!res.ok) throw new Error(`Could not load ${path} (${res.status})`);
  return res.json() as Promise<T>;
}

function cached<T>(cache: Map<string, Promise<T>>, key: string, load: () => Promise<T>): Promise<T> {
  let p = cache.get(key);
  if (!p) {
    p = load();
    // Forget failures so the reader can retry after a dropped connection.
    p.catch(() => cache.delete(key));
    cache.set(key, p);
  }
  return p;
}

export function loadBook(translation: string, book: string): Promise<BookText> {
  return cached(bookCache, `${translation}/${book}`, () => getJson<BookText>(`${translation}/${book}.json`));
}

/** Number of chapters in each book of a translation. */
export function loadChapterCounts(translation: string): Promise<Record<string, number>> {
  return cached(countCache, translation, () => getJson(`${translation}/books.json`));
}

export async function getPassage(
  translation: string,
  book: string,
  chapter: number,
  fromVerse = 1,
  toVerse = Number.POSITIVE_INFINITY,
): Promise<Passage> {
  const text = await loadBook(translation, book);
  const ch = text[chapter - 1];
  if (!ch) throw new Error(`${book} ${chapter} is not in ${translation}`);
  const verses = ch
    .map((t, i) => ({ verse: i + 1, text: t }))
    .filter((v) => v.text && v.verse >= fromVerse && v.verse <= toVerse);
  return { translation, book, chapter, verses };
}

/** Chapter counts for a translation, or null while they load (or if they fail to). For React screens. */
export function useChapterCounts(translation: string): Record<string, number> | null {
  const [state, setState] = useState<{ id: string; counts: Record<string, number> } | null>(null);
  useEffect(() => {
    let live = true;
    loadChapterCounts(translation).then(
      (counts) => live && setState({ id: translation, counts }),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [translation]);
  return state?.id === translation ? state.counts : null;
}
