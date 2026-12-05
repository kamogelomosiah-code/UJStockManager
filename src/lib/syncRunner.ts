import type { Cloud } from '../cloud/types.ts';
import { profileFromPlace, profileFromPrefs, reconcile } from './sync.ts';
import type { Place, Prefs, Profile } from './types.ts';

export interface SyncDeps {
  getPlace(): Place | null;
  adoptPlace(place: Place): void;
  subscribePlace(listener: () => void): () => void;
  getPrefs(): Prefs;
  adoptPrefs(prefs: Prefs): void;
  subscribePrefs(listener: () => void): () => void;
}

/** The place is sent at most this often while the user reads. */
export const PLACE_INTERVAL_MS = 4000;
/** Settings are sent this long after the last change. */
export const PREFS_DELAY_MS = 800;

/**
 * Keeps this device and the user's account in step while they are signed in.
 * On start: take whichever of place/settings is newer. After that: send changes (place at most every few seconds).
 * Returns a function that stops it.
 */
export function startSync(cloud: Cloud, uid: string, deps: SyncDeps): () => void {
  let stopped = false;
  let placeTimer: ReturnType<typeof setTimeout> | undefined;
  let prefsTimer: ReturnType<typeof setTimeout> | undefined;
  let sentPlaceAt = 0;
  let sentPrefsAt = 0;
  const unsubscribe: (() => void)[] = [];

  const send = async (fields: Profile) => {
    try {
      await cloud.saveProfile(uid, fields);
      return true;
    } catch (e) {
      console.warn('Could not save to your account; will try again on the next change', e);
      return false;
    }
  };

  const flushPlace = async () => {
    placeTimer = undefined;
    const place = deps.getPlace();
    if (stopped || !place || place.updatedAt <= sentPlaceAt) return;
    if (await send(profileFromPlace(place))) sentPlaceAt = Math.max(sentPlaceAt, place.updatedAt);
  };

  const flushPrefs = async () => {
    prefsTimer = undefined;
    const prefs = deps.getPrefs();
    if (stopped || prefs.updatedAt <= sentPrefsAt) return;
    if (await send(profileFromPrefs(prefs))) sentPrefsAt = Math.max(sentPrefsAt, prefs.updatedAt);
  };

  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      if (placeTimer) clearTimeout(placeTimer);
      if (prefsTimer) clearTimeout(prefsTimer);
      void flushPlace();
      void flushPrefs();
    }
  };

  void (async () => {
    let remote: Profile | null = null;
    try {
      remote = await cloud.loadProfile(uid);
    } catch (e) {
      console.warn('Could not load your saved place', e);
    }
    if (stopped) return;
    const result = reconcile({ place: deps.getPlace(), prefs: deps.getPrefs() }, remote);
    if (result.place && result.place !== deps.getPlace()) deps.adoptPlace(result.place);
    if (result.prefs !== deps.getPrefs()) deps.adoptPrefs(result.prefs);
    // Whatever now sits on the device is at least as new as the account, except when we push it below.
    sentPlaceAt = result.pushPlace ? 0 : (result.place?.updatedAt ?? 0);
    sentPrefsAt = result.pushPrefs ? 0 : result.prefs.updatedAt;

    unsubscribe.push(
      deps.subscribePlace(() => {
        if (!placeTimer) placeTimer = setTimeout(flushPlace, PLACE_INTERVAL_MS);
      }),
      deps.subscribePrefs(() => {
        if (prefsTimer) clearTimeout(prefsTimer);
        prefsTimer = setTimeout(flushPrefs, PREFS_DELAY_MS);
      }),
    );
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
      unsubscribe.push(() => document.removeEventListener('visibilitychange', onVisibility));
    }
    await Promise.all([flushPlace(), flushPrefs()]);
  })();

  return () => {
    stopped = true;
    if (placeTimer) clearTimeout(placeTimer);
    if (prefsTimer) clearTimeout(prefsTimer);
    unsubscribe.forEach((u) => u());
  };
}
