// Highlighted verses. Kept on this device straight away (no account needed); synced to the account when signed in.
import { useSyncExternalStore } from 'react';
import { cleanHighlights } from './sync.ts';
import type { HighlightColor, Highlights } from './types.ts';

const KEY = 'app.highlights';

function load(): Highlights {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { items: cleanHighlights(saved.items), updatedAt: Number(saved.updatedAt) || 0 };
  } catch {
    return { items: {}, updatedAt: 0 };
  }
}

let current: Highlights = typeof localStorage === 'undefined' ? { items: {}, updatedAt: 0 } : load();
const listeners = new Set<() => void>();

function commit(next: Highlights) {
  current = next;
  localStorage.setItem(KEY, JSON.stringify(current));
  listeners.forEach((l) => l());
}

export const refOf = (book: string, chapter: number, verse: number) => `${book}.${chapter}.${verse}`;
export const getHighlights = (): Highlights => current;

/** Colour these verses, or clear them when colour is null. */
export function setHighlight(refs: string[], color: HighlightColor | null): void {
  const items = { ...current.items };
  for (const r of refs) {
    if (color) items[r] = color;
    else delete items[r];
  }
  commit({ items, updatedAt: Date.now() });
}

export function adoptHighlights(h: Highlights): void {
  commit(h);
}

export function subscribeHighlights(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const useHighlights = (): Highlights => useSyncExternalStore(subscribeHighlights, getHighlights);
