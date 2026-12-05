// Progress on reading plans. Kept on this device straight away (no account needed); synced to the account when signed in.
import { useSyncExternalStore } from 'react';
import { cleanPlans } from './sync.ts';
import type { PlanProgress, PlansState } from './types.ts';

const KEY = 'app.plans';

function load(): PlansState {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { items: cleanPlans(saved.items), updatedAt: Number(saved.updatedAt) || 0 };
  } catch {
    return { items: {}, updatedAt: 0 };
  }
}

let current: PlansState = typeof localStorage === 'undefined' ? { items: {}, updatedAt: 0 } : load();
const listeners = new Set<() => void>();

function commit(next: PlansState) {
  current = next;
  if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(current));
  listeners.forEach((l) => l());
}

export const getPlans = (): PlansState => current;

function change(id: string, update: (p: PlanProgress | undefined, now: number) => PlanProgress | null) {
  const now = Date.now();
  const items = { ...current.items };
  const next = update(items[id], now);
  if (next) items[id] = next;
  else delete items[id];
  commit({ items, updatedAt: now });
}

/** Start (or restart) a plan from day 1. */
export const startPlan = (id: string) => change(id, (_, now) => ({ startedAt: now, at: now, done: [] }));
export const stopPlan = (id: string) => change(id, () => null);

/** Tick or untick a day. */
export function setDayDone(id: string, day: number, done: boolean): void {
  change(id, (p, now) => {
    const base = p ?? { startedAt: now, at: now, done: [] };
    const days = new Set(base.done);
    if (done) days.add(day);
    else days.delete(day);
    return { ...base, at: now, done: [...days].sort((a, b) => a - b) };
  });
}

/** The first day not yet read (days are 1-based), or null when the plan is finished. */
export function nextDay(p: PlanProgress | undefined, dayCount: number): number | null {
  const done = new Set(p?.done ?? []);
  for (let d = 1; d <= dayCount; d++) if (!done.has(d)) return d;
  return null;
}

export function adoptPlans(p: PlansState): void {
  commit(p);
}

export function subscribePlans(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const usePlans = (): PlansState => useSyncExternalStore(subscribePlans, getPlans);
