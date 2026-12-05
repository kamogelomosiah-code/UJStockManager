import { API_URL } from '../config.ts';
import { createApiCloud, probeAccounts } from './api.ts';
import type { Cloud } from './types.ts';

/** Finds out whether this site has accounts. Returns null when it doesn't (the app then works without sign-in). */
export async function loadCloud(): Promise<Cloud | null> {
  if (import.meta.env.VITE_CLOUD === 'memory') {
    return (await import('./memory.ts')).createMemoryCloud(); // pretend accounts for demos; real builds leave this out
  }
  const info = await probeAccounts(API_URL);
  return info ? createApiCloud(API_URL, info) : null;
}
