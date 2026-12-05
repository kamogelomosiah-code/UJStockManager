import { useCallback, useEffect, useRef, useState } from 'react';
import { BOOK_BY_CODE } from '../data/books.ts';
import { DEFAULT_TRANSLATION, TRANSLATION_BY_ID } from '../data/translations.ts';

/** Where the reader is. Kept in the address (#/BSB/JHN/3/16) so any chapter or verse can be shared as a link. */
export interface Location {
  translation: string;
  book: string;
  chapter: number;
  verse?: number;
}

const LAST_KEY = 'bible.last';
const START: Location = { translation: DEFAULT_TRANSLATION, book: 'JHN', chapter: 1 };

export function toHash(loc: Location): string {
  return `#/${loc.translation}/${loc.book}/${loc.chapter}${loc.verse ? `/${loc.verse}` : ''}`;
}

export function fromHash(hash: string): Location | null {
  const [t, b, c, v] = hash.replace(/^#\/?/, '').split('/');
  if (!TRANSLATION_BY_ID[t] || !BOOK_BY_CODE[b?.toUpperCase()]) return null;
  const chapter = Math.max(1, Number(c) || 1);
  const verse = Number(v) || undefined;
  return { translation: t, book: b.toUpperCase(), chapter, verse };
}

function initial(): Location {
  const fromUrl = fromHash(location.hash);
  if (fromUrl) return fromUrl;
  try {
    const saved = JSON.parse(localStorage.getItem(LAST_KEY) || 'null');
    if (saved && fromHash(toHash(saved))) return { ...saved, verse: undefined };
  } catch {
    /* ignore */
  }
  return START;
}

export function useLocation() {
  const [loc, setLoc] = useState<Location>(initial);
  const current = useRef(loc);
  current.current = loc;

  useEffect(() => {
    const onHash = () => {
      const next = fromHash(location.hash);
      if (next) setLoc(next);
    };
    addEventListener('hashchange', onHash);
    return () => removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const hash = toHash(loc);
    if (location.hash !== hash) history.replaceState(null, '', hash);
    localStorage.setItem(LAST_KEY, JSON.stringify(loc));
  }, [loc]);

  const go = useCallback((patch: Partial<Location>) => {
    const cur = current.current;
    const next = { ...cur, verse: undefined, ...patch };
    // New chapter: add a history entry so the phone's back button returns to the last chapter.
    if (next.book !== cur.book || next.chapter !== cur.chapter) history.pushState(null, '', toHash(next));
    setLoc(next);
  }, []);

  return [loc, go] as const;
}
