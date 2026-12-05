import type { Cloud } from '../cloud/types.ts';
import { profileFromHighlights, profileFromPlace, profileFromPrefs, reconcile, reconcileHighlights } from './sync.ts';
import type { Highlights, Place, Prefs, Profile } from './types.ts';

export interface SyncDeps {
  getPlace(): Place | null;
  adoptPlace(place: Place): void;
  subscribePlace(listener: () => void): () => void;
  getPrefs(): Prefs;
  adoptPrefs(prefs: Prefs): void;
  subscribePrefs(listener: () => void): () => void;
  /** Highlights are optional so older callers keep working. */
  getHighlights?(): Highlights;
  adoptHighlights?(h: Highlights): void;
  subscribeHighlights?(listener: () => void): () => void;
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
  let hlTimer: ReturnType<typeof setTimeout> | undefined;
  let sentHlAt = 0;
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

  const flushHighlights = async () => {
    hlTimer = undefined;
    const h = deps.getHighlights?.();
    if (stopped || !h || h.updatedAt <= sentHlAt) return;
    if (await send(profileFromHighlights(h))) sentHlAt = Math.max(sentHlAt, h.updatedAt);
  };

  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      if (placeTimer) clearTimeout(placeTimer);
      if (prefsTimer) clearTimeout(prefsTimer);
      if (hlTimer) clearTimeout(hlTimer);
      void flushPlace();
      void flushPrefs();
      void flushHighlights();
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
    if (deps.getHighlights && deps.adoptHighlights) {
      const hl = reconcileHighlights(deps.getHighlights(), remote);
      if (hl.highlights !== deps.getHighlights()) deps.adoptHighlights(hl.highlights);
      sentHlAt = hl.push ? 0 : hl.highlights.updatedAt;
    }

    unsubscribe.push(
      deps.subscribePlace(() => {
        if (!placeTimer) placeTimer = setTimeout(flushPlace, PLACE_INTERVAL_MS);
      }),
      deps.subscribePrefs(() => {
        if (prefsTimer) clearTimeout(prefsTimer);
        prefsTimer = setTimeout(flushPrefs, PREFS_DELAY_MS);
      }),
    );
    if (deps.subscribeHighlights) {
      unsubscribe.push(
        deps.subscribeHighlights(() => {
          if (hlTimer) clearTimeout(hlTimer);
          hlTimer = setTimeout(flushHighlights, PREFS_DELAY_MS);
        }),
      );
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
      unsubscribe.push(() => document.removeEventListener('visibilitychange', onVisibility));
    }
    await Promise.all([flushPlace(), flushPrefs(), flushHighlights()]);
  })();

  return () => {
    stopped = true;
    if (placeTimer) clearTimeout(placeTimer);
    if (prefsTimer) clearTimeout(prefsTimer);
    if (hlTimer) clearTimeout(hlTimer);
    unsubscribe.forEach((u) => u());
  };
}
