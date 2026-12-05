// "Save my place": the book, chapter and verse the user last read. Kept in localStorage straight away,
// so it works offline and before sign-up; the account copy is handled in state/App.tsx.
import { useSyncExternalStore } from 'react';
import { BOOK_BY_CODE } from '../data/books.ts';
import type { Place } from './types.ts';

const KEY = 'app.place';

function valid(p: unknown): p is Place {
  const x = p as Place;
  return Boolean(x && BOOK_BY_CODE[x.book] && Number.isInteger(x.chapter) && x.chapter >= 1 && Number.isInteger(x.verse) && x.verse >= 1);
}

function load(): Place | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || 'null');
    return valid(p) ? { ...p, updatedAt: Number(p.updatedAt) || 0 } : null;
  } catch {
    return null;
  }
}

let current: Place | null = load();
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export const getPlace = (): Place | null => current;

/** The user is reading here now. Stamps the time, saves on this device, and tells the sync code. */
export function setPlace(next: { book: string; chapter: number; verse: number }): void {
  if (current && current.book === next.book && current.chapter === next.chapter && current.verse === next.verse) return;
  current = { ...next, updatedAt: Date.now() };
  localStorage.setItem(KEY, JSON.stringify(current));
  emit();
}

/** A place that came from the account: keep its own time so it is not mistaken for a new local change. */
export function adoptPlace(place: Place): void {
  if (!valid(place)) return;
  current = place;
  localStorage.setItem(KEY, JSON.stringify(current));
  emit();
}

export function subscribePlace(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const usePlace = (): Place | null => useSyncExternalStore(subscribePlace, getPlace);
