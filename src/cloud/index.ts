import { firebaseConfig } from '../config.ts';
import type { Cloud } from './types.ts';

/**
 * Loads the account service, or returns null when none is configured (the app then works without accounts).
 * The Firebase code is a separate download, fetched only after the first screen is showing.
 */
export async function loadCloud(): Promise<Cloud | null> {
  if (import.meta.env.VITE_CLOUD === 'memory') {
    return (await import('./memory.ts')).createMemoryCloud();
  }
  if (firebaseConfig.apiKey && firebaseConfig.projectId) {
    return (await import('./firebase.ts')).createFirebaseCloud(firebaseConfig);
  }
  return null;
}
