import type { Cloud } from '../cloud/types.ts';
import { profileFromHighlights, profileFromPlace, profileFromPlans, profileFromPrefs, reconcile, reconcileHighlights, reconcilePlans } from './sync.ts';
import type { Highlights, Place, PlansState, Prefs, Profile } from './types.ts';

export interface SyncDeps {
  getPlace(): Place | null;
  adoptPlace(place: Place): void;
  subscribePlace(listener: () => void): () => void;
  getPrefs(): Prefs;
  adoptPrefs(prefs: Prefs): void;
  subscribePrefs(listener: () => void): () => void;
  /** Highlights and plans are optional so older callers keep working. */
  getHighlights?(): Highlights;
  adoptHighlights?(h: Highlights): void;
  subscribeHighlights?(listener: () => void): () => void;
  getPlans?(): PlansState;
  adoptPlans?(p: PlansState): void;
  subscribePlans?(listener: () => void): () => void;
}

/** The place is sent at most this often while the user reads. */
export const PLACE_INTERVAL_MS = 4000;
/** Settings (and highlights, plans) are sent this long after the last change. */
export const PREFS_DELAY_MS = 800;

/** One kind of saved data that is sent a moment after it changes, newest wins. */
interface Channel {
  get(): { updatedAt: number } | null;
  toProfile(v: never): Profile;
  subscribe(l: () => void): () => void;
  /** How long to wait after a change; `throttle` sends at most once per wait instead of after the last change. */
  wait: number;
  throttle?: boolean;
  timer?: ReturnType<typeof setTimeout>;
  sentAt: number;
}

/**
 * Keeps this device and the user's account in step while they are signed in.
 * On start: take whichever of place/settings/highlights/plans is newer. After that: send changes.
 * Returns a function that stops it.
 */
export function startSync(cloud: Cloud, uid: string, deps: SyncDeps): () => void {
  let stopped = false;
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

  const channels: Channel[] = [
    { get: deps.getPlace, toProfile: profileFromPlace as Channel['toProfile'], subscribe: deps.subscribePlace, wait: PLACE_INTERVAL_MS, throttle: true, sentAt: 0 },
    { get: deps.getPrefs, toProfile: profileFromPrefs as Channel['toProfile'], subscribe: deps.subscribePrefs, wait: PREFS_DELAY_MS, sentAt: 0 },
  ];
  const [placeCh, prefsCh] = channels;
  let hlCh: Channel | null = null;
  let plansCh: Channel | null = null;
  if (deps.getHighlights && deps.adoptHighlights && deps.subscribeHighlights) {
    hlCh = { get: deps.getHighlights, toProfile: profileFromHighlights as Channel['toProfile'], subscribe: deps.subscribeHighlights, wait: PREFS_DELAY_MS, sentAt: 0 };
    channels.push(hlCh);
  }
  if (deps.getPlans && deps.adoptPlans && deps.subscribePlans) {
    plansCh = { get: deps.getPlans, toProfile: profileFromPlans as Channel['toProfile'], subscribe: deps.subscribePlans, wait: PREFS_DELAY_MS, sentAt: 0 };
    channels.push(plansCh);
  }

  const flush = async (ch: Channel) => {
    ch.timer = undefined;
    const v = ch.get();
    if (stopped || !v || v.updatedAt <= ch.sentAt) return;
    if (await send(ch.toProfile(v as never))) ch.sentAt = Math.max(ch.sentAt, v.updatedAt);
  };

  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
      for (const ch of channels) {
        if (ch.timer) clearTimeout(ch.timer);
        void flush(ch);
      }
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
    placeCh.sentAt = result.pushPlace ? 0 : (result.place?.updatedAt ?? 0);
    prefsCh.sentAt = result.pushPrefs ? 0 : result.prefs.updatedAt;
    if (hlCh) {
      const hl = reconcileHighlights(deps.getHighlights!(), remote);
      if (hl.highlights !== deps.getHighlights!()) deps.adoptHighlights!(hl.highlights);
      hlCh.sentAt = hl.push ? 0 : hl.highlights.updatedAt;
    }
    if (plansCh) {
      const pl = reconcilePlans(deps.getPlans!(), remote);
      if (pl.plans !== deps.getPlans!()) deps.adoptPlans!(pl.plans);
      plansCh.sentAt = pl.push ? 0 : pl.plans.updatedAt;
    }

    for (const ch of channels) {
      unsubscribe.push(
        ch.subscribe(() => {
          if (ch.throttle) {
            if (!ch.timer) ch.timer = setTimeout(() => flush(ch), ch.wait);
            return;
          }
          if (ch.timer) clearTimeout(ch.timer);
          ch.timer = setTimeout(() => flush(ch), ch.wait);
        }),
      );
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
      unsubscribe.push(() => document.removeEventListener('visibilitychange', onVisibility));
    }
    await Promise.all(channels.map(flush));
  })();

  return () => {
    stopped = true;
    for (const ch of channels) if (ch.timer) clearTimeout(ch.timer);
    unsubscribe.forEach((u) => u());
  };
}
